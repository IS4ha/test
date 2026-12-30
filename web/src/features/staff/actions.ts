"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/server/db";
import { runJobs } from "@/server/emails";
import { allowVisitor } from "@/server/guest";
import { authClient, requireStaff, signedIn } from "@/server/staff";
import { readOffer, vehicleSchema } from "./offer";

export type FormState = { problem?: string; done?: string };
const slowDown = { problem: "Too many tries. Please wait 15 minutes." };

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const auth = await authClient();
  if (!(await allowVisitor("staff-sign-in", 10, 900))) return slowDown;
  const { error } = await auth.auth.signInWithPassword({ email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") });
  // The same answer for a wrong email and a wrong password, so neither can be guessed.
  if (error) return { problem: "That email and password did not match." };
  redirect("/staff/verify");
}

export async function signOut() {
  await (await authClient()).auth.signOut({ scope: "local" });
  redirect("/staff/sign-in");
}

/** Creates the secret for an authenticator app. Only possible before the first one is set up. */
export async function startTwoStep(): Promise<{ picture: string; secret: string; factor: string } | { problem: string }> {
  if (!(await signedIn())) redirect("/staff/sign-in");
  if (!(await allowVisitor("staff-enrol", 10, 900))) return { problem: slowDown.problem };
  const { mfa } = (await authClient()).auth;
  const { data: list } = await mfa.listFactors();
  if (!list || list.totp.length) return { problem: "Two-step sign-in is already set up." };
  for (const old of list.all) if (old.status === "unverified") await mfa.unenroll({ factorId: old.id });
  const { data, error } = await mfa.enroll({ factorType: "totp", friendlyName: "Authenticator app" });
  return error ? { problem: "We could not start. Please try again." } : { picture: data.totp.qr_code, secret: data.totp.secret, factor: data.id };
}

export async function checkCode(_: FormState, form: FormData): Promise<FormState> {
  if (!(await signedIn())) redirect("/staff/sign-in");
  if (!(await allowVisitor("staff-code", 10, 900))) return slowDown;
  const input = z.object({ factor: z.uuid(), code: z.string().transform((s) => s.replace(/\s/g, "")).pipe(z.string().regex(/^\d{6}$/)) })
    .safeParse({ factor: form.get("factor"), code: form.get("code") });
  if (!input.success) return { problem: "Enter the 6 numbers shown in your app." };
  const { error } = await (await authClient()).auth.mfa.challengeAndVerify({ factorId: input.data.factor, code: input.data.code });
  if (error) return { problem: "That code did not work. Wait for the next one and try again." };
  redirect("/staff");
}

const uuid = z.uuid();
const answers: Record<string, string> = {
  already_answered: "Someone has already answered this request, or the customer cancelled it. Refresh the page.",
  vehicle_not_bookable: "That car cannot be booked. It is an example, or it is not published.",
  does_not_fit: "That car is too small for this group and their cases.",
  bad_times: "Check when the car is free again. It must be after pickup, cover every hour of an hourly hire, and be before any return journey starts.",
  too_soon: "There is not enough time left for the customer to pay before pickup.",
  vehicle_busy: "That car already has a journey or an offer at that time, including the gap kept between journeys.",
};

export async function sendOffer(id: string, _: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff();
  const booking = await db.staffBooking(staff.id, uuid.parse(id));
  if (!booking) return { problem: "This request no longer exists." };
  const read = readOffer(form, booking.return_at !== null);
  if ("problem" in read) return { problem: read.problem };
  const result = await db.offer(staff.id, id, read.offer);
  if (result !== "offered") return { problem: answers[result] };
  after(runJobs);
  redirect(`/staff/bookings/${id}`);
}

export async function declineRequest(id: string, _: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff();
  const result = await db.decline(staff.id, uuid.parse(id), String(form.get("message") ?? "").trim().slice(0, 1000));
  if (result !== "declined") return { problem: answers[result] };
  after(runJobs);
  redirect(`/staff/bookings/${id}`);
}

export async function saveVehicle(_: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff();
  if (staff.role !== "admin") return { problem: "Only an administrator can change cars." };
  const v = vehicleSchema.safeParse(Object.fromEntries(form));
  if (!v.success) return { problem: v.error.issues.map((i) => i.message).join(". ") };
  const result = await db.saveVehicle(staff.id, v.data);
  if (result === "in_use") return { problem: "This car has a booking or an open offer, so it must stay published, cannot become an example, and must still fit that group and their cases." };
  if (result !== "saved") return { problem: "This car could not be saved." };
  redirect("/staff/vehicles?saved=1");
}
