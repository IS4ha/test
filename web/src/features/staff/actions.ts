"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/server/db";
import { runJobs } from "@/server/jobs";
import { allowVisitor } from "@/server/guest";
import { invite, recover } from "@/server/people";
import { authClient, requireAdmin, requireStaff, requireWorker, signedIn } from "@/server/staff";
import { londonToUtc } from "@/features/booking/schema";
import { driverSchema, inviteSchema, partnerSchema, readOffer, toPence, vehicleSchema } from "./offer";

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
  redirect(form.get("next") === "password" ? "/staff/password" : "/staff/home");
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
  const staff = await requireAdmin();
  const v = vehicleSchema.safeParse(Object.fromEntries(form));
  if (!v.success) return { problem: v.error.issues.map((i) => i.message).join(". ") };
  const result = await db.saveVehicle(staff.id, v.data);
  if (result === "in_use") return { problem: "This car has a booking or an open offer, so it must stay published, cannot become an example, and must still fit that group and their cases." };
  if (result !== "saved") return { problem: "This car could not be saved." };
  redirect("/staff/vehicles?saved=1");
}

const oops = (e: z.ZodError) => ({ problem: [...new Set(e.issues.map((i) => i.message))].join(". ") + "." });

const assignProblems: Record<string, string> = {
  not_ready: "Only a paid booking can have a chauffeur.", not_active: "This chauffeur is not active.",
  vehicle_licence: "The car's licence is missing or ends before this journey. Update it under Cars.",
  vehicle_insurance: "The car's insurance is missing or ends before this journey. Update it under Cars.",
  not_this_car: "This chauffeur is not set up to drive this car.", driver_licence: "This chauffeur's licence is missing or ends before this journey.",
  driver_busy: "This chauffeur is already working or off at that time.",
};

export async function assignDriver(id: string, _: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff();
  const driver = uuid.safeParse(form.get("driver"));
  if (!driver.success) return { problem: "Choose a chauffeur." };
  const result = await db.assign(staff.id, uuid.parse(id), driver.data);
  if (result !== "assigned") return { problem: assignProblems[result] ?? "This chauffeur could not be assigned." };
  after(runJobs);
  redirect(`/staff/bookings/${id}`);
}

export async function cancelBooking(id: string, _: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff();
  const typed = String(form.get("refund") ?? "0").trim();
  const refund = toPence(typed);
  if (refund === null) return { problem: "Enter how much to send back, like 100 or 0." };
  if (form.get("sure") !== "on") return { problem: "Tick the box to show you are sure." };
  const result = await db.cancelForCustomer(staff.id, uuid.parse(id), refund, String(form.get("message") ?? "").trim().slice(0, 1000));
  if (result === "bad_refund") return { problem: "You cannot send back more than the customer paid." };
  if (result === "too_late") return { problem: "This booking can no longer be cancelled. Refresh the page." };
  after(runJobs);
  redirect(`/staff/bookings/${id}`);
}

/** Starting or finishing a journey: the chauffeur's own, or any for the office. The database checks which. */
export async function moveJourney(id: string, to: "in_progress" | "completed", _: FormState): Promise<FormState> {
  void _;
  const worker = await requireWorker();
  const result = await db.moveJourney(worker.id, uuid.parse(id), z.enum(["in_progress", "completed"]).parse(to));
  if (result === "too_early") return { problem: "It is too early to start this journey." };
  if (result === "return_first") return { problem: "The return journey is still to come. Finish after it." };
  if (result in assignProblems) return { problem: `${assignProblems[result]}${worker.role === "driver" ? " Call the office." : ""}` };
  if (result !== "moved") return { problem: "This journey has changed. Refresh the page." };
  redirect(worker.role === "driver" ? "/driver" : `/staff/bookings/${id}`);
}

export async function blockTime(kind: "vehicle" | "driver", id: string, _: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff();
  const get = (k: string) => String(form.get(k) ?? "");
  const from = londonToUtc(get("fromDate"), get("fromTime"));
  const until = londonToUtc(get("untilDate"), get("untilTime"));
  if (!from || !until) return { problem: "Choose when it starts and ends." };
  const result = await db.block(staff.id, z.enum(["vehicle", "driver"]).parse(kind), uuid.parse(id), from, until, get("note").trim().slice(0, 200));
  if (result === "busy") return { problem: "There is already a booking, an offer or time off in those hours." };
  if (result === "bad_times") return { problem: "The end must be after the start, and within a year." };
  redirect(kind === "vehicle" ? "/staff/vehicles?saved=1" : "/staff/chauffeurs?saved=1");
}

export async function unblockTime(kind: "vehicle" | "driver", id: string) {
  const staff = await requireStaff();
  await db.unblock(staff.id, uuid.parse(id));
  redirect(kind === "vehicle" ? "/staff/vehicles?saved=1" : "/staff/chauffeurs?saved=1");
}

export async function saveDriver(_: FormState, form: FormData): Promise<FormState> {
  const staff = await requireAdmin();
  const d = driverSchema.safeParse({ ...Object.fromEntries(form), vehicles: form.getAll("vehicles") });
  if (!d.success) return oops(d.error);
  const result = await db.saveDriver(staff.id, d.data);
  if (result === "in_use") return { problem: "This chauffeur still has journeys. Give them to someone else first." };
  if (result !== "saved") return { problem: "This chauffeur could not be saved." };
  redirect("/staff/chauffeurs?saved=1");
}

export async function savePartner(_: FormState, form: FormData): Promise<FormState> {
  const staff = await requireAdmin();
  const p = partnerSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return oops(p.error);
  const { share, ...rest } = p.data;
  if ((await db.savePartner(staff.id, { ...rest, share_bp: share })) !== "saved") return { problem: "This partner could not be saved." };
  redirect("/staff/partners?saved=1");
}

export async function invitePerson(_: FormState, form: FormData): Promise<FormState> {
  const staff = await requireAdmin();
  const p = inviteSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return oops(p.error);
  const { role, link } = p.data.job;
  const person = await invite(p.data.email);
  if (!person) return { problem: "We could not make this account. Please try again." };
  const result = await db.setRole(staff.id, person.user, role, link);
  if (result === "yourself") return { problem: "You cannot change your own role." };
  if (result === "already_linked") return { problem: "That chauffeur already has a sign-in. Remove it first." };
  if (!person.sent) return { problem: "The account is ready, but the email could not be sent. They can use “Forgotten your password?” on the sign-in page." };
  redirect("/staff/people?saved=1");
}

export async function removePerson(id: string) {
  const staff = await requireAdmin();
  await db.setRole(staff.id, uuid.parse(id), null, null);
  redirect("/staff/people?saved=1");
}

/* ---------- Passwords ---------- */

export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { problem: "Enter an email address like name@example.com" };
  if (!(await allowVisitor("staff-forgot", 5, 3600))) return { problem: "Too many tries. Please wait an hour." };
  after(async () => { await recover(email.data); });
  // The same answer for everyone, so nobody can find out who works here.
  return { done: "If that address has an account, a link is on its way. It works for one hour." };
}

/** A press, not a visit, uses the link: some email systems open links to check them. */
export async function openWelcome(type: string, key: string) {
  const auth = await authClient();
  const ok = (await allowVisitor("staff-welcome", 10, 900))
    && !(await auth.auth.verifyOtp({ type: z.enum(["invite", "recovery"]).parse(type), token_hash: z.string().max(200).parse(key) })).error;
  redirect(ok ? "/staff/password" : "/staff/forgot?problem=link");
}

export async function choosePassword(_: FormState, form: FormData): Promise<FormState> {
  if (!(await signedIn())) redirect("/staff/sign-in");
  const password = String(form.get("password") ?? "");
  if (password.length < 12 || password.length > 72) return { problem: "Use between 12 and 72 characters. Three or four unrelated words work well." };
  const { error } = await (await authClient()).auth.updateUser({ password });
  if (error?.code === "same_password") return { problem: "Choose a password you have not used here before." };
  if (error) return { problem: "That password could not be saved. It may be too easy to guess. Try another." };
  redirect("/staff/verify");
}
