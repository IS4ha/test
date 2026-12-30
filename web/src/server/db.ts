import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { bookingStatuses } from "@/features/booking/status";
import { config } from "./config";

/** Holds the secret key. Used for the database functions, and by people.ts to create sign-ins. */
export function serverClient() {
  const { supabase } = config();
  if (!supabase) throw new Error("The database is not connected");
  return createClient(supabase.url, supabase.secretKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

/** Calls one of the database functions in supabase/migrations. The secret key has no rights on tables. */
async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await serverClient().rpc(name, args);
  // Only the code and message: details can hold personal information.
  if (error) throw new Error(`${name} failed: ${error.code} ${error.message}`);
  return data;
}

const moment = z.string().transform((s) => new Date(s));
const status = z.enum(bookingStatuses);
const paymentStatus = z.enum(["paid", "refund_due", "refunded", "refund_failed"]);

const customerBooking = z.object({
  id: z.string(), reference: z.string(), status, can_pay: z.boolean(),
  journey_type: z.string(), pickup: z.string(), stops: z.array(z.string()), destination: z.string().nullable(),
  pickup_at: moment, hours: z.number().nullable(), return_at: moment.nullable(), flight: z.string().nullable(),
  passengers: z.number(), luggage: z.number(), vehicle_choice: z.string(), vehicle_name: z.string().nullable(), vehicle_category: z.string().nullable(),
  total_pence: z.number().nullable(), deposit_pence: z.number().nullable(), offer_expires_at: moment.nullable(),
  driver_name: z.string().nullable(), registration: z.string().nullable(),
  payment_returned: z.boolean(), refund_pence: z.number(), staff_message: z.string(), cancel_message: z.string(), email: z.string(), name: z.string(), link_until: moment,
});
export type CustomerBooking = z.output<typeof customerBooking>;

const staffRow = z.object({
  id: z.string(), reference: z.string(), status, pickup_at: moment, pickup: z.string(), destination: z.string().nullable(),
  journey_type: z.string(), passengers: z.number(), name: z.string(), created_at: moment, vehicle_name: z.string().nullable(),
});
const staffBooking = customerBooking.omit({ can_pay: true, vehicle_category: true, link_until: true, payment_returned: true, refund_pence: true, registration: true }).extend({
  phone: z.string(), notes: z.string(), extras: z.array(z.string()), created_at: moment,
  busy_until: moment.nullable(), return_busy_until: moment.nullable(),
  drivers: z.array(z.object({ id: z.string(), name: z.string(), problem: z.string().nullable() })), driver_id: z.string().nullable(), partner_share_pence: z.number().nullable(),
  events: z.array(z.object({ to: status, at: moment, by_staff: z.boolean() })),
  payments: z.array(z.object({ status: paymentStatus, amount_pence: z.number(), refund_pence: z.number().nullable(), at: moment })),
});
const block = z.object({ id: z.string(), from: moment, until: moment, note: z.string() });
const vehicle = z.object({
  id: z.string(), name: z.string(), category: z.string(), passengers: z.number(), cases: z.number(),
  licence_number: z.string().nullable(), status: z.enum(["draft", "published", "retired"]), is_demo: z.boolean(),
  registration: z.string().nullable(), licence_expires: z.string().nullable(), insurance_expires: z.string().nullable(),
  partner_id: z.string().nullable(), partner_name: z.string().nullable(), blocks: z.array(block),
});
const driver = z.object({
  id: z.string(), name: z.string(), phone: z.string(), email: z.string(), licence_number: z.string().nullable(), licence_expires: z.string().nullable(),
  active: z.boolean(), partner_id: z.string().nullable(), partner_name: z.string().nullable(), can_sign_in: z.boolean(), vehicles: z.array(z.string()), blocks: z.array(block),
});
export type Driver = z.output<typeof driver>;
const partner = z.object({ id: z.string(), name: z.string(), share_bp: z.number(), active: z.boolean() });
export type Partner = z.output<typeof partner>;
export const roles = ["driver", "partner", "dispatcher", "admin"] as const;
export type Role = (typeof roles)[number];
const job = customerBooking.pick({
  id: true, reference: true, status: true, journey_type: true, pickup: true, stops: true, destination: true, pickup_at: true, hours: true,
  return_at: true, flight: true, passengers: true, luggage: true, name: true, registration: true,
}).extend({ extras: z.array(z.string()), notes: z.string(), phone: z.string(), vehicle_name: z.string() });
const partnerView = z.object({
  name: z.string(), share_bp: z.number(),
  vehicles: z.array(vehicle.pick({ name: true, registration: true, status: true, licence_expires: true, insurance_expires: true })),
  journeys: z.array(z.object({ reference: z.string(), status, pickup_at: moment, busy_until: moment, vehicle_name: z.string(), driver_name: z.string().nullable(), share_pence: z.number() })),
});
export type Vehicle = z.output<typeof vehicle>;

export const db = {
  allow: async (key: string, max: number, seconds: number) => z.boolean().parse(await call("hit_rate_limit", { p_key: key, p_max: max, p_seconds: seconds })),
  submit: async (request: Record<string, unknown>) =>
    z.object({ id: z.string(), reference: z.string(), link_until: moment }).parse(await call("submit_request", { p_request: request })),
  booking: async (id: string) => customerBooking.nullable().parse(await call("customer_booking", { p_booking: id })),
  cancel: async (id: string) => z.enum(["cancelled", "too_late", "not_found"]).parse(await call("customer_cancel", { p_booking: id })),
  startPayment: async (id: string, minutes: number) =>
    z.discriminatedUnion("ok", [
      z.object({ ok: z.literal(false) }),
      z.object({ ok: z.literal(true), amount_pence: z.number(), currency: z.string(), reference: z.string(), email: z.string(), full: z.boolean() }),
    ]).parse(await call("start_payment", { p_booking: id, p_page_minutes: minutes })),
  recordPayment: async (p: { booking: string; session: string; intent: string; amount: number; currency: string }) =>
    z.object({ payment_id: z.string(), status: paymentStatus })
      .parse(await call("record_payment", { p_booking: p.booking, p_session: p.session, p_intent: p.intent, p_amount: p.amount, p_currency: p.currency })),
  recordRefund: async (payment: string, refund: string, outcome: "pending" | "succeeded" | "failed") =>
    void (await call("record_refund", { p_payment: payment, p_refund: refund, p_outcome: outcome })),

  staffRole: async (user: string) => z.enum(roles).nullable().parse(await call("staff_role_of", { p_actor: user })),
  staffBookings: async (user: string) => z.array(staffRow).parse(await call("staff_bookings", { p_actor: user })),
  staffBooking: async (user: string, id: string) => staffBooking.nullable().parse(await call("staff_booking", { p_actor: user, p_booking: id })),
  offer: async (user: string, id: string, o: { vehicle: string; total: number; deposit: number; busyUntil: Date; returnBusyUntil: Date | null; hours: number; message: string }) =>
    z.enum(["offered", "already_answered", "vehicle_not_bookable", "does_not_fit", "bad_times", "too_soon", "vehicle_busy"]).parse(await call("staff_offer", {
      p_actor: user, p_booking: id, p_vehicle: o.vehicle, p_total: o.total, p_deposit: o.deposit, p_busy_until: o.busyUntil.toISOString(),
      p_return_busy_until: o.returnBusyUntil?.toISOString() ?? null, p_offer_hours: o.hours, p_message: o.message,
    })),
  decline: async (user: string, id: string, message: string) => z.enum(["declined", "already_answered"]).parse(await call("staff_decline", { p_actor: user, p_booking: id, p_message: message })),
  vehicles: async (user: string) => z.array(vehicle).parse(await call("staff_vehicles", { p_actor: user })),
  saveVehicle: async (user: string, v: Record<string, unknown>) => z.enum(["saved", "admin_only", "not_found", "in_use"]).parse(await call("staff_save_vehicle", { p_actor: user, p_vehicle: v })),

  cancelForCustomer: async (user: string, id: string, refund: number, message: string) =>
    z.enum(["cancelled", "too_late", "bad_refund"]).parse(await call("staff_cancel", { p_actor: user, p_booking: id, p_refund: refund, p_message: message })),
  assign: async (user: string, id: string, driverId: string) => z.string().parse(await call("staff_assign", { p_actor: user, p_booking: id, p_driver: driverId })),
  block: async (user: string, kind: "vehicle" | "driver", id: string, from: Date, until: Date, note: string) =>
    z.enum(["blocked", "busy", "bad_times"]).parse(await call("staff_block", { p_actor: user, p_kind: kind, p_id: id, p_from: from.toISOString(), p_until: until.toISOString(), p_note: note })),
  unblock: async (user: string, id: string) => void (await call("staff_unblock", { p_actor: user, p_block: id })),
  drivers: async (user: string) => z.array(driver).parse(await call("staff_drivers", { p_actor: user })),
  partners: async (user: string) => z.array(partner).parse(await call("staff_partners", { p_actor: user })),
  saveDriver: async (user: string, d: Record<string, unknown>) => z.enum(["saved", "in_use", "not_found"]).parse(await call("admin_save_driver", { p_actor: user, p_driver: d })),
  savePartner: async (user: string, p: Record<string, unknown>) => z.enum(["saved", "not_found"]).parse(await call("admin_save_partner", { p_actor: user, p_partner: p })),
  people: async (user: string) =>
    z.array(z.object({ user_id: z.string(), email: z.string(), role: z.enum(roles), works_as: z.string().nullable() })).parse(await call("admin_people", { p_actor: user })),
  setRole: async (user: string, person: string, role: Role | null, link: string | null) =>
    z.enum(["saved", "yourself", "already_linked"]).parse(await call("admin_set_role", { p_actor: user, p_user: person, p_role: role, p_link: link })),
  history: async (user: string) =>
    z.array(z.object({ id: z.number(), action: z.string(), details: z.record(z.string(), z.unknown()), at: moment, who: z.string().nullable(), subject: z.string().nullable() })).parse(await call("admin_history", { p_actor: user })),

  driverJobs: async (user: string) => z.array(job).parse(await call("driver_jobs", { p_actor: user })),
  moveJourney: async (user: string, id: string, to: "in_progress" | "completed") =>
    z.string().parse(await call("move_journey", { p_actor: user, p_booking: id, p_to: to })),
  partnerView: async (user: string) => partnerView.parse(await call("partner_view", { p_actor: user })),
  bookingsFor: async (email: string) => z.array(customerBooking).parse(await call("customer_bookings", { p_email: email })),
  refundsToMake: async () => z.array(z.object({ payment_id: z.string(), payment_intent: z.string(), refund_pence: z.number() })).parse(await call("refunds_to_make", {})),

  expireOffers: async () => z.number().parse(await call("expire_offers", {})),
  claimEmails: async (limit: number) => z.array(z.object({ id: z.string(), kind: z.string(), booking: customerBooking, still_true: z.boolean(), refund_pence: z.number().nullable(), driver: z.object({ name: z.string(), email: z.string() }).nullable() })).parse(await call("claim_emails", { p_limit: limit })),
  finishEmail: async (id: string, error: string | null) => void (await call("finish_email", { p_email: id, p_error: error })),
};
