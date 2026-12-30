import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readRequest } from "@/features/booking/request";
import { emptyDraft } from "@/features/booking/schema";
import { money, ukTime } from "@/features/booking/words";
import { toPence } from "@/features/staff/offer";
import { config } from "@/server/config";
import { makeToken, readToken } from "@/server/links";

const secret = "s".repeat(32);
const year = new Date().getUTCFullYear() + 1;
const draft = { ...emptyDraft, pickup: "Test Street", destination: "Test Hotel", date: `${year}-07-01`, time: "14:30", vehicle: "luxury-suvs", name: "Test Person", email: "test@example.com", phone: "029 2000 0000" };

describe("private links", () => {
  const id = randomUUID();
  const soon = new Date(Date.now() + 60_000);
  it("open their own booking", () => expect(readToken(makeToken(id, soon, secret), secret)).toBe(id));
  it("stop when they end, or when anything is changed", () => {
    expect(readToken(makeToken(id, new Date(Date.now() - 1000), secret), secret)).toBeNull();
    expect(readToken(makeToken(id, soon, secret), "x".repeat(32))).toBeNull();
    const [a, , c] = makeToken(id, soon, secret).split(".");
    expect(readToken(`${a}.zzzzzzz.${c}`, secret)).toBeNull();
    for (const bad of ["", ".", "..", "a.b.c", "a.b.c.d"]) expect(readToken(bad, secret)).toBeNull();
  });
});

describe("a request on the server", () => {
  const row = (change = {}) => { const r = readRequest({ ...draft, ...change }, randomUUID()); return "row" in r ? r.row : r.errors; };
  it("stores summer time as the right moment", () => expect(row().pickup_at).toBe(`${year}-07-01T13:30:00.000Z`));
  it("ignores a price, a status and answers that do not apply", () => {
    const r = row({ total_pence: 1, status: "confirmed", flight: "BA123", extras: ["ribbons", "child-seat"] });
    expect(r).not.toHaveProperty("total_pence");
    expect(r).not.toHaveProperty("status");
    expect(r).toMatchObject({ flight: null, extras: ["child-seat"] });
  });
  it("refuses a group that does not fit, and nonsense", () => {
    expect(row({ passengers: "8" })).toHaveProperty("vehicle");
    for (const bad of [null, "x", 5, [], {}]) expect(readRequest(bad, "no")).toHaveProperty("errors");
  });
});

describe("money", () => {
  it.each([["250", 25000], ["£1,250.5", 125050], ["0.29", 29], ["19.99", 1999]])("reads %s", (t, p) => expect(toPence(t)).toBe(p));
  it.each(["", "-5", "1.234", "1,25", "12e3", "abc"])("refuses %s", (t) => expect(toPence(t)).toBeNull());
  it("is written plainly", () => { expect(money(12500)).toBe("£125"); expect(money(12550)).toBe("£125.50"); });
  it("times are shown as the UK clock", () => expect(ukTime(new Date("2027-07-01T13:30:00Z"))).toContain("14:30"));
});

describe("settings", () => {
  afterEach(() => vi.unstubAllEnvs());
  const all = { SITE_URL: "https://site.example", LINK_SECRET: secret, SUPABASE_URL: "https://x.example", SUPABASE_PUBLISHABLE_KEY: "p", SUPABASE_SECRET_KEY: "s" };
  const set = (o: Record<string, string>) => Object.entries(o).forEach(([k, v]) => vi.stubEnv(k, v));
  it("keep requests closed until everything is there and the owner says so", () => {
    expect(config().open).toBe(false);
    set(all); expect(config().open).toBe(false);
    set({ BOOKINGS_OPEN: "true" }); expect(config().open).toBe(true);
    set({ LINK_SECRET: "short" }); expect(config().open).toBe(false);
  });
  it("refuse real payments while the site is a preview, and stand-ins on a real site", () => {
    set({ ...all, STRIPE_WEBHOOK_SECRET: "w", STRIPE_SECRET_KEY: "sk_live_x", TEST_SERVICES_URL: "http://127.0.0.1:1" });
    expect(config().stripe).toBeNull();
    expect(config().testServices).toBeUndefined();
    set({ STRIPE_SECRET_KEY: "sk_test_x" });
    expect(config().stripe).toMatchObject({ live: false });
  });
});
