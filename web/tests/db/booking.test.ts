import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bookingStatuses, canMove } from "@/features/booking/status";
import { freshDatabase } from "../support/database";

let sql: postgres.Sql;
const admin: string = randomUUID();
const dispatcher: string = randomUUID();
const stranger: string = randomUUID();
let car: string;
let when = 0;

beforeAll(async () => {
  ({ sql } = await freshDatabase("supertaxi_db_test"));
  await sql`insert into auth.users (id) values (${admin}), (${dispatcher}), (${stranger})`;
  await sql`insert into public.user_roles (user_id, role) values (${admin}, 'admin'), (${dispatcher}, 'dispatcher')`;
});
afterAll(() => sql?.end());
beforeEach(async () => {
  when += 1;
  car = (await sql`insert into public.vehicles (name, category, passengers, cases, status, is_demo, licence_number, licence_expires, insurance_expires)
    values (${`Test car ${when}`}, 'luxury-suvs', 4, 4, 'published', false, 'PH1', '2031-01-01', '2031-01-01') returning id`)[0]!.id;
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
async function another() {
  return one<string>(sql`insert into public.vehicles (name, category, passengers, cases, status, is_demo, licence_number, licence_expires, insurance_expires)
    values ('Another car', 'luxury-suvs', 4, 4, 'published', false, 'PH1', '2031-01-01', '2031-01-01') returning id`);
}
/** A licensed chauffeur who may drive the current car. */
async function chauffeur() {
  const id = await one<string>(sql`insert into public.drivers (name, phone, email, licence_number, licence_expires) values ('Test Chauffeur', '02920000001', 'driver@example.com', 'D1', '2031-01-01') returning id`);
  await sql`insert into public.driver_vehicles values (${id}, ${car})`;
  return id;
}
async function login(role: "driver" | "partner", link: string) {
  const user = await one<string>(sql`insert into auth.users default values returning id`);
  expect(await one(sql`select public.admin_set_role(${admin}, ${user}, ${role}, ${link})`)).toBe("saved");
  return user;
}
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
    for (const f of ["require_staff(uuid)", "require_admin(uuid)", "require_driver(uuid)", "queue_email(uuid,text)", "note_change(uuid,text,uuid,jsonb)"]) {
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
    await sql`update public.bookings set driver_id = ${await chauffeur()} where id = ${id}`;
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

describe("chauffeurs", () => {
  const booked = async (change = {}) => { const id = await request(change); expect(await offer(id)).toBe("offered"); expect((await pay(id)).status).toBe("paid"); return id; };
  const assign = (id: string, driver: string, actor = dispatcher) => one<string>(sql`select public.staff_assign(${actor}, ${id}, ${driver})`);
  const move = (id: string, to: string, actor = dispatcher) => one<string>(sql`select public.move_journey(${actor}, ${id}, ${to})`);

  it("cannot be in two places, even when two people assign at once", async () => {
    const driver = await chauffeur();
    const first = await booked();
    car = await another();
    await sql`insert into public.driver_vehicles values (${driver}, ${car})`;
    const second = await booked();
    const results = await Promise.all([assign(first, driver), assign(second, driver)]);
    expect(results.sort()).toEqual(["assigned", "driver_busy"]);
  });
  it.each([
    ["driver_licence", "update public.drivers set licence_expires = '2030-05-31' where id = '$d'"],
    ["driver_licence", "update public.drivers set licence_number = null where id = '$d'"],
    ["not_active", "update public.drivers set active = false where id = '$d'"],
    ["not_this_car", "delete from public.driver_vehicles where driver_id = '$d'"],
    ["vehicle_licence", "update public.vehicles set licence_expires = '2030-05-31' where id = '$v'"],
    ["vehicle_insurance", "update public.vehicles set insurance_expires = null where id = '$v'"],
  ])("cannot take a journey with a problem: %s", async (problem, change) => {
    const driver = await chauffeur();
    const id = await booked();
    await sql.unsafe(change.replace("$d", driver).replace("$v", car));
    expect(await assign(id, driver)).toBe(problem);
    expect(await status(id)).toBe("confirmed");
  });
  it.each([
    ["driver_licence", "update public.drivers set licence_expires = '2030-05-31' where id = '$d'"],
    ["driver_licence", "update public.drivers set licence_expires = null where id = '$d'"],
    ["vehicle_licence", "update public.vehicles set licence_expires = '2030-05-31' where id = '$v'"],
    ["vehicle_insurance", "update public.vehicles set insurance_expires = '2030-05-31' where id = '$v'"],
  ])("cannot start once assigned if this changes: %s", async (problem, change) => {
    const driver = await chauffeur();
    const id = await booked();
    await assign(id, driver);
    await sql`update public.bookings set pickup_at = now() + interval '1 hour' where id = ${id}`;
    await sql.unsafe(change.replace("$d", driver).replace("$v", car));
    expect(await move(id, "in_progress")).toBe(problem);
    await expect(sql`update public.bookings set status = 'in_progress' where id = ${id}`).rejects.toThrow("licensed driver");
    expect(await status(id)).toBe("assigned");
  });
  it("cannot start a journey the office is giving to someone else at that moment", async () => {
    const [a, b] = [await chauffeur(), await chauffeur()];
    const userA = await login("driver", a);
    const id = await booked();
    await assign(id, a);
    await sql`update public.bookings set pickup_at = now() + interval '1 hour' where id = ${id}`;
    let start!: Promise<string>;
    await sql.begin(async (tx) => {
      await tx`select public.staff_assign(${dispatcher}, ${id}, ${b})`;
      start = move(id, "in_progress", userA);
      await expect.poll(() => one<number>(sql`select count(*)::int from pg_stat_activity where wait_event_type = 'Lock' and query like '%move_journey%'`)).toBe(1);
    });
    expect(await start).toBe("not_yours");
    expect(await status(id)).toBe("assigned");
  });
  it("cannot be sent before the customer has paid", async () => {
    const id = await request();
    await offer(id);
    expect(await assign(id, await chauffeur())).toBe("not_ready");
  });
  it("can be swapped, which frees the first and tells both", async () => {
    const [a, b] = [await chauffeur(), await chauffeur()];
    const id = await booked();
    await assign(id, a);
    expect(await assign(id, b)).toBe("assigned");
    expect(await sql`select 1 from public.driver_blocks where driver_id = ${a}`).toHaveLength(0);
    const kinds = (await sql`select kind from public.outbox where booking_id = ${id}`).map((e) => e.kind.split(":").slice(0, 2).join(":"));
    expect(kinds).toEqual(expect.arrayContaining([`driver_job:${a}`, `driver_removed:${a}`, `driver_job:${b}`]));
  });
  it("are not sent news that stopped being true while the email waited", async () => {
    const [a, b] = [await chauffeur(), await chauffeur()];
    const id = await booked();
    for (const d of [a, b, a]) await assign(id, d);
    await sql`update public.outbox set sent_at = now() where booking_id <> ${id}`;
    const emails = await one<{ kind: string; still_true: boolean }[]>(sql`select public.claim_emails(50)`);
    const facts = emails.filter((e) => /driver|chauffeur/.test(e.kind)).map((e) => `${e.kind.split(":")[0]} ${e.kind.split(":")[1] === a ? "a" : "b"} ${e.still_true}`);
    expect([...new Set(facts)].sort()).toEqual(["chauffeur_assigned a true", "chauffeur_assigned b false", "driver_job a true", "driver_job b false", "driver_removed a false", "driver_removed b true"]);
  });
  it("cannot finish a booking before its return journey", async () => {
    const id = await request({ return_at: at(20).toISOString() });
    expect(await offer(id, { back: at(22) })).toBe("offered");
    await pay(id);
    await assign(id, await chauffeur());
    await sql`update public.bookings set pickup_at = now() - interval '1 hour', return_at = now() + interval '1 hour' where id = ${id}`;
    expect(await move(id, "in_progress")).toBe("moved");
    expect(await move(id, "completed")).toBe("return_first");
    await sql`update public.bookings set return_at = now() - interval '1 minute' where id = ${id}`;
    expect(await move(id, "completed")).toBe("moved");
  });
  it("see and move only their own journeys, without price or email", async () => {
    const [a, b] = [await chauffeur(), await chauffeur()];
    const [userA, userB] = [await login("driver", a), await login("driver", b)];
    const id = await booked();
    await assign(id, a);
    const jobs = await one<Record<string, unknown>[]>(sql`select public.driver_jobs(${userA})`);
    expect(jobs.map((j) => j.id)).toEqual([id]);
    expect(Object.keys(jobs[0]!).filter((k) => /pence|email/.test(k))).toEqual([]);
    expect(await one(sql`select public.driver_jobs(${userB})`)).toEqual([]);
    expect(await move(id, "in_progress", userB)).toBe("not_yours");
    expect(await move(id, "in_progress", userA)).toBe("too_early");
    await sql`update public.bookings set pickup_at = now() + interval '1 hour' where id = ${id}`;
    expect(await move(id, "completed", userA)).toBe("not_now");
    expect(await move(id, "in_progress", userA)).toBe("moved");
    expect(await move(id, "in_progress", userA)).toBe("moved");
    expect(await move(id, "completed", userA)).toBe("moved");
    await expect(sql`select public.staff_bookings(${userA})`).rejects.toThrow("Not a staff member");
    await sql`update public.drivers set active = false where id = ${a}`;
    await expect(sql`select public.driver_jobs(${userA})`).rejects.toThrow("Not a chauffeur");
  });
  it("time off and servicing keep new work away, but never cut into a booking", async () => {
    const driver = await chauffeur();
    const block = (kind: string, id: string, from: number, until: number) => one<string>(sql`select public.staff_block(${dispatcher}, ${kind}, ${id}, ${at(from)}, ${at(until)}, 'Service')`);
    expect(await block("vehicle", car, 8, 20)).toBe("blocked");
    const id = await request();
    expect(await offer(id)).toBe("vehicle_busy");
    const [{ block_id }] = await sql`select id as block_id from public.vehicle_blocks where vehicle_id = ${car}` as unknown as [{ block_id: string }];
    await sql`select public.staff_unblock(${dispatcher}, ${block_id})`;
    expect(await offer(id)).toBe("offered");
    expect(await block("vehicle", car, 8, 20)).toBe("busy");
    const [{ hold }] = await sql`select id as hold from public.vehicle_blocks where booking_id = ${id}` as unknown as [{ hold: string }];
    await sql`select public.staff_unblock(${dispatcher}, ${hold})`; // not servicing, so it stays
    expect(await sql`select 1 from public.vehicle_blocks where id = ${hold}`).toHaveLength(1);
    expect(await block("driver", driver, 8, 20)).toBe("blocked");
    await pay(id);
    expect(await assign(id, driver)).toBe("driver_busy");
  });

  describe("cancelling from the office", () => {
    const cancel = (id: string, refund: number) => one<string>(sql`select public.staff_cancel(${dispatcher}, ${id}, ${refund}, 'Sorry')`);
    it("frees the car and chauffeur, and owes back what staff chose", async () => {
      const driver = await chauffeur();
      const id = await booked();
      await assign(id, driver);
      expect(await cancel(id, 10001)).toBe("bad_refund");
      expect(await cancel(id, -1)).toBe("bad_refund");
      expect(await cancel(id, 4000)).toBe("cancelled");
      expect(await cancel(id, 4000)).toBe("too_late");
      const owed = (await one<{ payment_intent: string; refund_pence: number; payment_id: string }[]>(sql`select public.refunds_to_make()`));
      const mine = await sql`select id from public.payments where booking_id = ${id}`;
      expect(owed.find((o) => o.payment_id === mine[0]!.id)).toMatchObject({ refund_pence: 4000 });
      expect(await one(sql`select public.customer_booking(${id})`)).toMatchObject({ status: "cancelled", refund_pence: 4000, cancel_message: "Sorry" });
      expect(await offer(await request())).toBe("offered");
      expect(await sql`select 1 from public.driver_blocks where driver_id = ${driver}`).toHaveLength(0);
    });
    it("each refund email names its own amount", async () => {
      const id = await booked();
      const twice = await pay(id);
      await cancel(id, 4000);
      await sql`select public.record_refund(${twice.payment_id}, 're_1', 'succeeded')`;
      await sql`update public.outbox set sent_at = now() where booking_id <> ${id}`;
      const emails = await one<{ kind: string; refund_pence: number | null }[]>(sql`select public.claim_emails(50)`);
      const amount = (kind: string) => emails.find((e) => e.kind.startsWith(kind))?.refund_pence;
      expect([amount("refunded:"), amount("cancelled_by_staff:"), amount("confirmed")]).toEqual([10000, 4000, null]);
    });
    it("does not say money was returned if the refund then failed", async () => {
      const id = await booked();
      const twice = await pay(id);
      await sql`select public.record_refund(${twice.payment_id}, 're_2', 'succeeded')`;
      await sql`select public.record_refund(${twice.payment_id}, 're_2', 'failed')`;
      await sql`update public.outbox set sent_at = now() where booking_id <> ${id}`;
      const emails = await one<{ kind: string; still_true: boolean }[]>(sql`select public.claim_emails(50)`);
      expect(emails.find((e) => e.kind.startsWith("refunded:"))?.still_true).toBe(false);
      expect(emails.find((e) => e.kind.startsWith("staff_refund_failed:"))?.still_true).toBe(true);
    });
    it("can give nothing back, and an unpaid offer can be withdrawn", async () => {
      const id = await booked();
      expect(await cancel(id, 0)).toBe("cancelled");
      expect(await one(sql`select status from public.payments where booking_id = ${id}`)).toBe("paid");
      const unpaid = await request();
      await offer(unpaid);
      expect(await cancel(unpaid, 0)).toBe("cancelled");
      expect((await pay(unpaid)).status).toBe("refund_due"); // they were already on the payment page
    });
  });

  describe("partners", () => {
    it("see their own journeys and share, and nothing about the customer", async () => {
      const partner = await one<string>(sql`insert into public.partners (name, share_bp) values ('Partner', 7525) returning id`);
      const other = await one<string>(sql`insert into public.partners (name, share_bp) values ('Other partner', 5000) returning id`);
      await sql`update public.vehicles set partner_id = ${partner} where id = ${car}`;
      const id = await booked({ name: "Secret Person", pickup: "Secret Street", email: "secret@example.com" });
      await assign(id, await chauffeur());
      await sql`update public.partners set share_bp = 1000 where id = ${partner}`; // agreed share does not change afterwards
      expect(await assign(id, await chauffeur())).toBe("assigned"); // nor when someone else drives
      const view = await one<{ journeys: { share_pence: number }[] }>(sql`select public.partner_view(${await login("partner", partner)})`);
      expect(view.journeys.map((j) => j.share_pence)).toEqual([30100]);
      expect(JSON.stringify(view)).not.toMatch(/secret/i);
      expect((await one<{ journeys: unknown[]; vehicles: unknown[] }>(sql`select public.partner_view(${await login("partner", other)})`))).toMatchObject({ journeys: [], vehicles: [] });
      await expect(sql`select public.partner_view(${dispatcher})`).rejects.toThrow("Not a partner");
    });
  });

  it("only an administrator manages people, and never their own role", async () => {
    const set = (actor: string, user: string, role: string | null) => one(sql`select public.admin_set_role(${actor}, ${user}, ${role}, null)`);
    await expect(set(dispatcher, stranger, "admin")).rejects.toThrow("Not an administrator");
    await expect(sql`select public.admin_people(${dispatcher})`).rejects.toThrow("Not an administrator");
    await expect(sql`select public.admin_history(${dispatcher})`).rejects.toThrow("Not an administrator");
    expect(await set(admin, admin, null)).toBe("yourself");
    expect(await set(admin, stranger, "dispatcher")).toBe("saved");
    expect(await set(admin, stranger, null)).toBe("saved");
    await expect(sql`delete from public.audit_log`).rejects.toThrow("kept");
  });
  it("a customer's list holds only their own bookings", async () => {
    const id = await request({ email: "Mine@example.com" });
    expect((await one<{ id: string }[]>(sql`select public.customer_bookings('mine@example.com')`)).map((b) => b.id)).toEqual([id]);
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
