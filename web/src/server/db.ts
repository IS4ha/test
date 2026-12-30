import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { bookingStatuses } from "@/features/booking/status";
import { config } from "./config";

/** Calls one of the database functions in supabase/migrations. The secret key can do nothing else. */
async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
  const { supabase } = config();
  if (!supabase) throw new Error("The database is not connected");
  const client = createClient(supabase.url, supabase.secretKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await client.rpc(name, args);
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
  payment_returned: z.boolean(), staff_message: z.string(), email: z.string(), name: z.string(), link_until: moment,
});
export type CustomerBooking = z.output<typeof customerBooking>;

const staffRow = z.object({
  id: z.string(), reference: z.string(), status, pickup_at: moment, pickup: z.string(), destination: z.string().nullable(),
  journey_type: z.string(), passengers: z.number(), name: z.string(), created_at: moment, vehicle_name: z.string().nullable(),
});
const staffBooking = customerBooking.omit({ can_pay: true, vehicle_category: true, link_until: true, payment_returned: true }).extend({
  phone: z.string(), notes: z.string(), extras: z.array(z.string()), created_at: moment,
  busy_until: moment.nullable(), return_busy_until: moment.nullable(),
  events: z.array(z.object({ to: status, at: moment, by_staff: z.boolean() })),
  payments: z.array(z.object({ status: paymentStatus, amount_pence: z.number(), at: moment })),
});
const vehicle = z.object({
  id: z.string(), name: z.string(), category: z.string(), passengers: z.number(), cases: z.number(),
  licence_number: z.string().nullable(), status: z.enum(["draft", "published", "retired"]), is_demo: z.boolean(),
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
    z.object({ payment_id: z.string(), status: paymentStatus, payment_intent: z.string(), refund_id: z.string().nullable() })
      .parse(await call("record_payment", { p_booking: p.booking, p_session: p.session, p_intent: p.intent, p_amount: p.amount, p_currency: p.currency })),
  recordRefund: async (payment: string, refund: string, outcome: "pending" | "succeeded" | "failed") =>
    void (await call("record_refund", { p_payment: payment, p_refund: refund, p_outcome: outcome })),

  staffRole: async (user: string) => z.enum(["dispatcher", "admin"]).nullable().parse(await call("staff_role_of", { p_actor: user })),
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

  expireOffers: async () => z.number().parse(await call("expire_offers", {})),
  claimEmails: async (limit: number) => z.array(z.object({ id: z.string(), kind: z.string(), booking: customerBooking })).parse(await call("claim_emails", { p_limit: limit })),
  finishEmail: async (id: string, error: string | null) => void (await call("finish_email", { p_email: id, p_error: error })),
};
