"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { config } from "@/server/config";
import { db } from "@/server/db";
import { runJobs } from "@/server/jobs";
import { allowVisitor, guestBooking, openBooking } from "@/server/guest";
import { fingerprint } from "@/server/links";
import { paymentPage } from "@/server/payments";
import { readRequest } from "./request";
import type { Errors } from "./schema";

export type SendResult = { errors?: Errors; message?: string };
const busy = "Something went wrong on our side, and your request was not sent. Please try again.";

/** Open to everyone, so it checks everything and limits how often it can be used. */
export async function sendRequest(draft: unknown, key: unknown): Promise<SendResult> {
  const { open, linkSecret } = config();
  if (!open || !linkSecret) return { message: "Online requests are not open yet. Nothing has been sent." };
  const read = readRequest(draft, key);
  if ("errors" in read) return { errors: read.errors, message: "Please check your answers. Something needs changing before we can send this." };
  let reference: string;
  try {
    const allowed = (await allowVisitor("request", 8, 3600)) && (await db.allow(`email:${fingerprint(read.row.email.toLowerCase(), linkSecret)}`, 5, 3600));
    if (!allowed) return { message: "That is a lot of requests in a short time. Please wait an hour, or contact us." };
    const saved = await db.submit(read.row);
    await openBooking(saved.id, saved.reference, saved.link_until);
    reference = saved.reference;
  } catch (e) {
    console.error("Request failed", e instanceof Error ? e.message : "");
    return { message: busy };
  }
  after(runJobs);
  redirect(`/booking/${reference}`);
}

/** Both actions below work only for the browser holding this booking's private link. */
export async function payDeposit(reference: string) {
  const booking = await guestBooking(String(reference));
  if (!booking) redirect("/reserve");
  const page = (await allowVisitor("pay", 20, 3600)) ? await paymentPage(booking.id) : null;
  redirect(page ?? `/booking/${booking.reference}?problem=pay`);
}

export async function cancelRequest(reference: string) {
  const booking = await guestBooking(String(reference));
  if (!booking) redirect("/reserve");
  const result = await db.cancel(booking.id);
  after(runJobs);
  redirect(`/booking/${booking.reference}${result === "cancelled" ? "" : "?problem=cancel"}`);
}
