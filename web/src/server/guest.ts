import "server-only";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { config } from "./config";
import { type CustomerBooking, db } from "./db";
import { fingerprint, makeToken, readToken, seal, unseal } from "./links";

const COOKIE = "booking-key";
export const isReference = (s: string) => /^ST-[A-Z2-9]{6}$/.test(s);

/** Lets this browser see one booking. Kept to that booking's own page. */
export async function openBooking(id: string, reference: string, until: Date) {
  const { linkSecret, siteUrl } = config();
  (await cookies()).set(COOKIE, makeToken(id, until, linkSecret!), {
    httpOnly: true, secure: siteUrl!.startsWith("https:"), sameSite: "lax", path: `/booking/${reference}`, expires: until,
  });
}

/* ---------- Customers who opened a sign-in link ---------- */

const ACCOUNT = "account-key";
const DAY = 86_400_000;

/** The email address this browser has shown it owns, or null. */
export async function accountEmail(): Promise<string | null> {
  await connection(); // Never built in advance.
  const { linkSecret, staffReady } = config();
  return staffReady && linkSecret ? unseal("account", (await cookies()).get(ACCOUNT)?.value ?? "", linkSecret) : null;
}

export async function openAccount(email: string) {
  const { linkSecret, siteUrl } = config();
  const until = new Date(Date.now() + 30 * DAY);
  (await cookies()).set(ACCOUNT, seal("account", email, until, linkSecret!), { httpOnly: true, secure: siteUrl!.startsWith("https:"), sameSite: "lax", path: "/", expires: until });
}
export const closeAccount = async () => void (await cookies()).delete(ACCOUNT);

/** A booking this browser may see: by its private link, or by owning the email address. Checked again on every page and action. */
export async function guestBooking(reference: string): Promise<CustomerBooking | null> {
  const { linkSecret, staffReady } = config();
  if (!staffReady || !linkSecret || !isReference(reference)) return null;
  const id = readToken((await cookies()).get(COOKIE)?.value ?? "", linkSecret);
  const booking = id ? await db.booking(id) : null;
  if (booking?.reference === reference) return booking;
  const email = await accountEmail();
  return email ? (await db.bookingsFor(email)).find((b) => b.reference === reference) ?? null : null;
}

/** True while this visitor has tries left. The network address is scrambled before it is counted. */
export async function allowVisitor(what: string, max: number, seconds: number): Promise<boolean> {
  const h = await headers();
  const address = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return db.allow(`${what}:${fingerprint(address, config().linkSecret!)}`, max, seconds);
}
