import { NextResponse } from "next/server";
import { config } from "@/server/config";
import { db } from "@/server/db";
import { openBooking } from "@/server/guest";
import { readToken } from "@/server/links";

/** The link in an email. It moves the key into a cookie, so it does not stay in the address bar. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { linkSecret, siteUrl, staffReady } = config();
  if (!staffReady) return new Response("Not found", { status: 404 });
  const id = readToken((await params).token, linkSecret!);
  const booking = id ? await db.booking(id) : null;
  if (booking) await openBooking(booking.id, booking.reference, booking.link_until);
  const res = NextResponse.redirect(`${siteUrl}/booking/${booking?.reference ?? "ended"}`);
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  return res;
}
