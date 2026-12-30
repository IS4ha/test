import "server-only";
import { cookies, headers } from "next/headers";
import { config } from "./config";
import { type CustomerBooking, db } from "./db";
import { fingerprint, makeToken, readToken } from "./links";

const COOKIE = "booking-key";
export const isReference = (s: string) => /^ST-[A-Z2-9]{6}$/.test(s);

/** Lets this browser see one booking. Kept to that booking's own page. */
export async function openBooking(id: string, reference: string, until: Date) {
  const { linkSecret, siteUrl } = config();
  (await cookies()).set(COOKIE, makeToken(id, until, linkSecret!), {
    httpOnly: true, secure: siteUrl!.startsWith("https:"), sameSite: "lax", path: `/booking/${reference}`, expires: until,
  });
}

/** The booking this browser holds a private link for. Checked again on every page and action. */
export async function guestBooking(reference: string): Promise<CustomerBooking | null> {
  const { linkSecret, staffReady } = config();
  if (!staffReady || !linkSecret || !isReference(reference)) return null;
  const id = readToken((await cookies()).get(COOKIE)?.value ?? "", linkSecret);
  const booking = id ? await db.booking(id) : null;
  return booking?.reference === reference ? booking : null;
}

/** True while this visitor has tries left. The network address is scrambled before it is counted. */
export async function allowVisitor(what: string, max: number, seconds: number): Promise<boolean> {
  const h = await headers();
  const address = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return db.allow(`${what}:${fingerprint(address, config().linkSecret!)}`, max, seconds);
}
