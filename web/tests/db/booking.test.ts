import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bookingStatuses, canMove } from "@/features/booking/status";
import { freshDatabase } from "../support/database";

let sql: postgres.Sql;
const admin = randomUUID();
const dispatcher = randomUUID();
const stranger = randomUUID();
let car: string;
let when = 0;

beforeAll(async () => {
  ({ sql } = await freshDatabase("supertaxi_db_test"));
  await sql`insert into auth.users (id) values (${admin}), (${dispatcher}), (${stranger})`;
  await sql`insert into public.user_roles values (${admin}, 'admin'), (${dispatcher}, 'dispatcher')`;
});
afterAll(() => sql?.end());
beforeEach(async () => {
  when += 1;
  car = (await sql`insert into public.vehicles (name, category, passengers, cases, status, is_demo)
    values (${`Test car ${when}`}, 'luxury-suvs', 4, 4, 'published', false) returning id`)[0]!.id;
});

const at = (hours: number) => new Date(Date.UTC(2030, 5, 1, 0) + hours * 3_600_000);
const one = async <T>(q: postgres.PendingQuery<postgres.Row[]>) => Object.values((await q)[0]!)[0] as T;

async function request(change: Record<string, unknown> = {}) {
  const r = await one<{ id: string; reference: string }>(sql`select public.submit_request(${sql.json({
    request_key: randomUUID(), journey_type: "one-way", pickup: "Test Street", destination: "Test Hotel", pickup_at: at(10).toISOString(),
    passengers: 2, luggage: 1, vehicle_choice: "luxury-suvs", name: "Test Person", email: "test@example.com", phone: "02920000000", ...change,
  } as never)})`);
  return r.id;
}
const offer = (booking: string, o: { actor?: string; vehicle?: string; until?: Date; back?: Date | null; deposit?: number; total?: number; hours?: number } = {}) =>
  one<string>(sql`select public.staff_offer(${o.actor ?? dispatcher}, ${booking}, ${o.vehicle ?? car}, ${o.total ?? 40000}, ${o.deposit ?? 10000},
    ${o.until ?? at(12)}, ${o.back ?? null}, ${o.hours ?? 24}, '')`);
const pay = (booking: string, session = randomUUID(), amount = 10000, currency = "gbp") =>
  one<{ status: string; payment_id: string }>(sql`select public.record_payment(${booking}, ${session}, 'pi_test', ${amount}, ${currency})`);
const status = (id: string) => one<string>(sql`select status from public.bookings where id = ${id}`);
const lapse = async (id: string) => {
  await sql`update public.bookings set offer_expires_at = now() - interval '1 minute' where id = ${id}`;
  await sql`update public.vehicle_blocks set held_until = now() - interval '1 minute' where booking_id = ${id}`;
};

describe("who can see what", () => {
  it.each(["anon", "authenticated", "service_role"])("%s can touch no table", async (role) => {
    const tables = await sql`select tablename from pg_tables where schemaname = 'public'`;
    expect(tables.length).toBeGreaterThan(8);
    for (const { tablename } of tables) {
      for (const action of ["select", "insert", "update", "delete"]) {
        expect(await one(sql`select has_table_privilege(${role}, ${`public.${tablename}`}, ${action})`), `${tablename} ${action}`).toBe(false);
      }
    }
  });
  it.each(["anon", "authenticated"])("%s can call no function", async (role) => {
    const open = await sql`select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege(${role}, oid, 'execute')`;
    expect(open.map((f) => f.proname)).toEqual([]);
  });
  it("has Row Level Security on every table", async () => {
    expect(await sql`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`).toHaveLength(0);
  });
  it("keeps internal helpers away from the website's key too", async () => {
    for (const f of ["require_staff(uuid)", "queue_email(uuid,text)"]) {
      expect(await one(sql`select has_function_privilege('service_role', ${`public.${f}`}, 'execute')`)).toBe(false);
    }
  });
  it("refuses staff work from anyone without a role, and vehicles from a dispatcher", async () => {
    const id = await request();
    await expect(offer(id, { actor: stranger })).rejects.toThrow("Not a staff member");
    await expect(sql`select public.staff_bookings(${stranger})`).rejects.toThrow("Not a staff member");
    await expect(sql`select public.staff_booking(${stranger}, ${id})`).rejects.toThrow("Not a staff member");
    const v = sql.json({ name: "New", category: "supercars", passengers: 1, cases: 0, status: "draft", is_demo: true });
    expect(await one(sql`select public.staff_save_vehicle(${dispatcher}, ${v})`)).toBe("admin_only");
    expect(await one(sql`select public.staff_save_vehicle(${admin}, ${v})`)).toBe("saved");
  });
});

describe("a request", () => {
  it("sent twice makes one booking", async () => {
    const request_key = randomUUID();
    const [a, b] = await Promise.all([request({ request_key }), request({ request_key })]);
    expect(a).toBe(b);
  });
  it("in the past is refused", async () => {
    await expect(request({ pickup_at: "2020-01-01T10:00:00Z" })).rejects.toThrow("has passed");
  });
  it("cannot be deleted, and its history cannot be rewritten", async () => {
    const id = await request();
    await expect(sql`delete from public.bookings where id = ${id}`).rejects.toThrow("kept");
    await expect(sql`update public.booking_events set to_status = 'completed' where booking_id = ${id}`).rejects.toThrow("kept");
  });
  it("records who answered it", async () => {
    const id = await request();
    await offer(id);
    const events = await sql`select to_status, actor from public.booking_events where booking_id = ${id} order by id`;
    expect(events.map((e) => [e.to_status, e.actor])).toEqual([["requested", null], ["awaiting_payment", dispatcher]]);
  });
});

describe("an offer", () => {
  it("cannot use a demonstration, draft or too small car", async () => {
    const id = await request({ passengers: 5 });
    expect(await offer(id)).toBe("does_not_fit");
    await sql`update public.vehicles set is_demo = true, passengers = 8 where id = ${car}`;
    expect(await offer(id)).toBe("vehicle_not_bookable");
    await sql`update public.vehicles set is_demo = false, status = 'draft' where id = ${car}`;
    expect(await offer(id)).toBe("vehicle_not_bookable");
  });
  it("refuses a deposit larger than the price", async () => {
    await expect(offer(await request(), { total: 100, deposit: 200 })).rejects.toThrow();
  });
  it("cannot take the same car twice, even at the same instant", async () => {
    const ids = await Promise.all(Array.from({ length: 6 }, () => request()));
    const results = await Promise.all(ids.map((id) => offer(id)));
    expect(results.filter((r) => r === "offered")).toHaveLength(1);
    expect(results.filter((r) => r === "vehicle_busy")).toHaveLength(5);
  });
  it("leaves time between journeys, including across midnight", async () => {
    expect(await offer(await request({ pickup_at: at(22).toISOString() }), { until: at(25) })).toBe("offered");
    expect(await offer(await request({ pickup_at: at(26).toISOString() }), { until: at(28) })).toBe("vehicle_busy"); // needs an hour each side
    expect(await offer(await request({ pickup_at: at(27).toISOString() }), { until: at(28) })).toBe("offered");
  });
  it("covers both legs of a return, and frees the car in between", async () => {
    const id = await request({ return_at: at(30).toISOString() });
    expect(await offer(id)).toBe("bad_times");
    expect(await offer(id, { back: at(32) })).toBe("offered");
    expect(await offer(await request({ pickup_at: at(20).toISOString() }), { until: at(22) })).toBe("offered");
    expect(await offer(await request({ pickup_at: at(31).toISOString() }), { until: at(33) })).toBe("vehicle_busy");
  });
  it("holds an hourly hire for every hour offered", async () => {
    const id = await request({ journey_type: "hourly", hours: 12, destination: null });
    expect(await offer(id, { until: at(11) })).toBe("bad_times");
    expect(await offer(id, { until: at(22) })).toBe("offered");
    expect(await offer(await request({ pickup_at: at(14).toISOString() }), { until: at(16) })).toBe("vehicle_busy");
  });
  it("joins two close journeys into one stay", async () => {
    expect(await offer(await request({ return_at: at(13).toISOString() }), { back: at(15) })).toBe("offered");
  });
  it("frees the car when it runs out", async () => {
    const first = await request();
    await offer(first);
    await lapse(first);
    expect((await one<{ status: string }>(sql`select public.customer_booking(${first})`)).status).toBe("expired");
    expect(await offer(await request())).toBe("offered");
    await sql`select public.expire_offers()`;
    expect(await status(first)).toBe("expired");
  });
  it("frees the car when the customer cancels", async () => {
    const first = await request();
    await offer(first);
    expect(await one(sql`select public.customer_cancel(${first})`)).toBe("cancelled");
    expect(await offer(await request())).toBe("offered");
  });
});

describe("payment", () => {
  const offered = async () => { const id = await request(); expect(await offer(id)).toBe("offered"); return id; };

  it("is the only way to confirm a booking", async () => {
    const id = await offered();
    await expect(sql`update public.bookings set status = 'confirmed' where id = ${id}`).rejects.toThrow("before it is paid");
    expect((await pay(id)).status).toBe("paid");
    expect(await status(id)).toBe("confirmed");
  });
  it("counts once, however often Stripe repeats itself", async () => {
    const id = await offered();
    const session = randomUUID();
    const results = await Promise.all(Array.from({ length: 5 }, () => pay(id, session)));
    expect(new Set(results.map((r) => r.payment_id)).size).toBe(1);
    expect(results.every((r) => r.status === "paid")).toBe(true);
    expect(await sql`select 1 from public.outbox where booking_id = ${id} and kind = 'confirmed'`).toHaveLength(1);
  });
  it("made twice is refunded once", async () => {
    const id = await offered();
    const results = await Promise.all([pay(id), pay(id)]);
    expect(results.map((r) => r.status).sort()).toEqual(["paid", "refund_due"]);
  });
  it.each([[9999, "gbp"], [10000, "usd"]])("of %d %s does not confirm", async (amount, currency) => {
    const id = await offered();
    expect((await pay(id, randomUUID(), amount, currency)).status).toBe("refund_due");
    expect(await status(id)).toBe("awaiting_payment");
  });
  it("arriving late still confirms if the car is free", async () => {
    const id = await offered();
    await lapse(id);
    await sql`select public.expire_offers()`;
    expect((await pay(id)).status).toBe("paid");
    expect(await status(id)).toBe("confirmed");
    expect(await offer(await request())).toBe("vehicle_busy");
  });
  it("arriving late is refunded if the car has gone", async () => {
    const id = await offered();
    await lapse(id);
    expect(await offer(await request())).toBe("offered");
    const p = await pay(id);
    expect(p.status).toBe("refund_due");
    expect(await status(id)).not.toBe("confirmed");
    const refund = async (outcome: string) => {
      await sql`select public.record_refund(${p.payment_id}, 're_test', ${outcome})`;
      return one(sql`select status from public.payments where id = ${p.payment_id}`);
    };
    expect(await refund("pending")).toBe("refund_due");
    expect(await sql`select 1 from public.outbox where booking_id = ${id} and kind like 'refunded:%'`).toHaveLength(0);
    expect(await refund("succeeded")).toBe("refunded");
    expect(await refund("pending")).toBe("refunded"); // an old message arriving late
    expect(await refund("failed")).toBe("refund_failed");
    expect(await refund("succeeded")).toBe("refund_failed");
    expect(await sql`select 1 from public.outbox where booking_id = ${id} and kind like 'staff_refund_failed:%'`).toHaveLength(1);
  });
  it.each(["is_demo = true", "status = 'retired'", "passengers = 1", "cases = 0"])("is refunded if the car now has %s", async (change) => {
    const id = await offered();
    await sql.unsafe(`update public.vehicles set ${change} where id = '${car}'`);
    expect(await one(sql`select public.start_payment(${id}, 31)`)).toEqual({ ok: false });
    expect((await pay(id)).status).toBe("refund_due");
    expect(await status(id)).toBe("awaiting_payment");
  });
  it("keeps a car with an open offer from becoming an example or too small", async () => {
    const id = await offered();
    const save = (is_demo: boolean, passengers = 4) => one(sql`select public.staff_save_vehicle(${admin}, ${sql.json({ id: car, name: "Same car", category: "luxury-suvs", passengers, cases: 4, status: "published", is_demo })})`);
    expect(await save(true)).toBe("in_use");
    expect(await save(false, 1)).toBe("in_use");
    expect(await save(false, 2)).toBe("saved");
    await sql`select public.customer_cancel(${id})`;
    expect(await save(true)).toBe("saved");
  });
  it("after cancelling is refunded", async () => {
    const id = await offered();
    await sql`select public.customer_cancel(${id})`;
    expect((await pay(id)).status).toBe("refund_due");
  });
  it("cannot start after the offer ends, and holds the car longer than the payment page", async () => {
    const id = await offered();
    await sql`update public.vehicle_blocks set held_until = now() + interval '1 minute' where booking_id = ${id}`;
    expect(await one(sql`select public.start_payment(${id}, 31)`)).toMatchObject({ ok: true, amount_pence: 10000 });
    expect(await one(sql`select held_until > now() + interval '40 minutes' from public.vehicle_blocks where booking_id = ${id}`)).toBe(true);
    await lapse(id);
    expect(await one(sql`select public.start_payment(${id}, 31)`)).toEqual({ ok: false });
  });
});

describe("rules shared with the website", () => {
  it("allows exactly the moves in status.ts", async () => {
    const id = await request();
    await offer(id);
    await sql`insert into public.payments (booking_id, checkout_session, payment_intent, amount_pence, currency, status) values (${id}, ${randomUUID()}, 'pi', 1, 'gbp', 'paid')`;
    for (const from of bookingStatuses) for (const to of bookingStatuses) {
      if (from === to) continue;
      const allowed = await sql.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        await tx`update public.bookings set status = ${from} where id = ${id}`;
        await tx`set local session_replication_role = origin`;
        await tx`update public.bookings set status = ${to} where id = ${id}`;
        throw new Error("undo");
      }).catch((e: Error) => { if (e.message === "undo") return true; if (/cannot move/.test(e.message)) return false; throw e; });
      expect(allowed, `${from} to ${to}`).toBe(canMove(from, to));
    }
  });
});

describe("limits and emails", () => {
  it("stops at the limit", async () => {
    const hit = () => one<boolean>(sql`select public.hit_rate_limit('test', 3, 60)`);
    const results = await Promise.all(Array.from({ length: 5 }, hit));
    expect(results.filter(Boolean)).toHaveLength(3);
  });
  it("hands each email to one sender only", async () => {
    await request();
    const claim = () => one<{ id: string }[]>(sql`select public.claim_emails(5)`);
    const ids = (await Promise.all([claim(), claim(), claim()])).flat().map((e) => e.id);
    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
