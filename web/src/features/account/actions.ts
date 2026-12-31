"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { FormState } from "@/features/staff/actions";
import { config } from "@/server/config";
import { db } from "@/server/db";
import { sendLink } from "@/server/emails";
import { allowVisitor, closeAccount, openAccount } from "@/server/guest";
import { fingerprint, seal, unseal } from "@/server/links";

const MINUTES = 20;

/** Emails a link that shows this address's bookings. No password, and no account to lose. */
export async function askForLink(_: FormState, form: FormData): Promise<FormState> {
  const { open, linkSecret, siteUrl } = config();
  if (!open || !linkSecret) return { problem: "This is not open yet." };
  const email = z.email().max(254).safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { problem: "Enter an email address like name@example.com" };
  const allowed = (await allowVisitor("account-link", 6, 3600)) && (await db.allow(`account:${fingerprint(email.data.toLowerCase(), linkSecret)}`, 4, 3600));
  if (!allowed) return { problem: "Too many tries. Please wait an hour." };
  after(async () => {
    try {
      if (!(await db.bookingsFor(email.data)).length) return;
      const key = seal("sign-in", email.data, new Date(Date.now() + MINUTES * 60_000), linkSecret);
      await sendLink(email.data, "See your bookings", ["Use this link to see your bookings. If you did not ask for it, ignore this email.", `It works once and ends in ${MINUTES} minutes.`], "See your bookings", `${siteUrl}/account/open?key=${key}`);
    } catch (e) {
      console.error("Sign-in link failed", e instanceof Error ? e.message : "");
    }
  });
  // The same answer either way, so nobody can find out who has travelled with us.
  return { done: `If we have bookings for that address, a link is on its way. It works for ${MINUTES} minutes.` };
}

/** Works once. A press, not a visit, uses the link: some email systems open links to check them. */
export async function enterAccount(key: string) {
  const { open, linkSecret } = config();
  const email = open && linkSecret ? unseal("sign-in", String(key), linkSecret) : null;
  if (!email || !(await db.allow(`used:${fingerprint(key, linkSecret!)}`, 1, MINUTES * 60 + 60))) redirect("/login?problem=link");
  await openAccount(email);
  redirect("/account");
}

export async function leaveAccount() {
  await closeAccount();
  redirect("/login");
}
