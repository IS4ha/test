import { notFound } from "next/navigation";
import { z } from "zod";
import { extras, londonNow } from "@/features/booking/schema";
import { Rows } from "@/features/booking/summary";
import { categoryName, journeyRows, money, ukTime } from "@/features/booking/words";
import { assignDriver, cancelBooking, declineRequest, moveJourney, sendOffer } from "@/features/staff/actions";
import { Choice, Field, Message, StaffForm, Tick } from "@/features/staff/form";
import { Fold, StaffShell } from "@/features/staff/shell";
import { statusNames } from "@/features/staff/styles";
import { db } from "@/server/db";
import { requireStaff } from "@/server/staff";

const paymentNames = { paid: "", refund_due: "being returned by Stripe", refunded: "returned to the customer", refund_failed: "REFUND FAILED. Return it in Stripe" };

export default async function StaffBookingPage({ params }: PageProps<"/staff/bookings/[id]">) {
  const staff = await requireStaff();
  const id = z.uuid().safeParse((await params).id);
  const b = id.success ? await db.staffBooking(staff.id, id.data) : null;
  if (!b) notFound();
  const cars = b.status === "requested" ? (await db.vehicles(staff.id)).filter((v) => v.status === "published" && !v.is_demo) : [];
  const day = londonNow(b.pickup_at).slice(0, 10);
  const finish = b.hours ? londonNow(new Date(b.pickup_at.getTime() + b.hours * 3_600_000)) : null;
  const request: [string, string][] = [
    ...journeyRows(b), ["Asked for", categoryName(b.vehicle_choice)],
    ["To arrange", extras.filter((e) => b.extras.includes(e.value)).map((e) => e.label).join(", ")], ["Notes", b.notes],
  ];
  const offer: [string, string][] = b.total_pence ? [
    ["Car", b.vehicle_name ?? ""], ["Total", money(b.total_pence)], ["Deposit", money(b.deposit_pence!)], ["Pay by", ukTime(b.offer_expires_at!)], ["Message", b.staff_message], ["Chauffeur", b.driver_name ?? ""],
    ["Partner earns", b.partner_share_pence === null ? "" : money(b.partner_share_pence)], ["On cancelling", b.cancel_message],
  ] : [];
  const paid = b.payments.find((p) => p.status === "paid")?.amount_pence ?? 0;
  const problems: Record<string, string> = { not_this_car: "does not drive this car", not_active: "not active", driver_licence: "chauffeur licence missing or ending", driver_busy: "busy or off", vehicle_licence: "car licence missing or ending", vehicle_insurance: "car insurance missing or ending" };

  const current = b.status === "assigned" ? b.drivers.find((d) => d.id === b.driver_id) : undefined;
  const blocked = b.status === "assigned" && (current ? current.problem : "not_active");

  return (
    <StaffShell title={b.reference} role={staff.role}>
      <p className="text-xl text-gold">{statusNames[b.status]}</p>
      {blocked && <p role="status" className="mt-4 border border-gold px-4 py-3">This journey cannot start: {b.driver_name}, {problems[blocked] ?? "not available"}. Fix that or change the chauffeur.</p>}
      <div className="mt-8 grid items-start gap-12 lg:grid-cols-2">
        <div className="min-w-0">
          <h2 className="text-2xl">Journey</h2>
          <Rows rows={request.filter(([, v]) => v)} className="mt-2" />
          <h2 className="mt-8 text-2xl">Customer</h2>
          <Rows rows={[["Name", b.name], ["Email", b.email], ["Phone", b.phone]]} className="mt-2" />
          {offer.length > 0 && <><h2 className="mt-8 text-2xl">Your offer</h2><Rows rows={offer.filter(([, v]) => v)} className="mt-2" /></>}
          {b.payments.length > 0 && <><h2 className="mt-8 text-2xl">Payments</h2><Rows rows={b.payments.map((p) => [money(p.amount_pence), p.refund_pence ? `${money(p.refund_pence)} ${paymentNames[p.status]}` : `Paid, ${ukTime(p.at)}`])} className="mt-2" /></>}
          <h2 className="mt-8 text-2xl">History</h2>
          <ul className="mt-2">{b.events.map((e, i) => <li key={i} className="py-1 text-mist">{ukTime(e.at)}: {e.to === "requested" ? "Request sent" : statusNames[e.to]}{e.by_staff && ", by staff"}</li>)}</ul>
        </div>

        {b.status === "requested" && (
          <div className="min-w-0">
            <h2 className="mb-4 text-2xl">Offer a car</h2>
            {cars.length === 0 ? <p className="text-mist">There is no car that can be booked. Add one under Cars, publish it, and untick “example only”.</p> : (
              <StaffForm action={sendOffer.bind(null, b.id)} label="Offer a car" submit="Send the offer" waiting="Sending">
                <Choice id="vehicle" label="Car" wide placeholder="Choose" options={cars.map((v) => {
                  const small = v.passengers < b.passengers || v.cases < b.luggage;
                  return { value: v.id, label: `${v.name}${small ? " (too small)" : ""}`, disabled: small };
                })} />
                <Field id="total" label="Full price (£)" required inputMode="decimal" autoComplete="off" />
                <Field id="deposit" label="To pay now (£)" required inputMode="decimal" autoComplete="off" />
                <Field id="busyDate" label={b.return_at ? "Free after the first journey: date" : "Car is free again: date"} type="date" required defaultValue={finish?.slice(0, 10) ?? day} />
                <Field id="busyTime" label="Time" type="time" required defaultValue={finish?.slice(11)} />
                {b.return_at && <>
                  <Field id="returnBusyDate" label="Free after the return: date" type="date" required defaultValue={londonNow(b.return_at).slice(0, 10)} />
                  <Field id="returnBusyTime" label="Time" type="time" required />
                </>}
                <Choice id="hours" label="Hold the car for" wide defaultValue="24" options={[["2", "2 hours"], ["6", "6 hours"], ["12", "12 hours"], ["24", "1 day"], ["48", "2 days"], ["72", "3 days"]].map(([value, label]) => ({ value: value!, label: label! }))} />
                <Message id="message" label="Message to the customer (optional)" />
              </StaffForm>
            )}
            <Fold title="Decline this request">
              <StaffForm action={declineRequest.bind(null, b.id)} label="Decline" submit="Decline and tell the customer" waiting="Sending"><Message id="decline-message" label="Message to the customer (optional)" /></StaffForm>
            </Fold>
          </div>
        )}

        {["awaiting_payment", "confirmed", "assigned", "in_progress"].includes(b.status) && (
          <div className="min-w-0">
            {(b.status === "confirmed" || b.status === "assigned") && (
              <>
                <h2 className="mb-4 text-2xl">{b.status === "assigned" ? "Change the chauffeur" : "Assign a chauffeur"}</h2>
                {b.drivers.length === 0 ? <p className="text-mist">No active chauffeurs yet. Add one under Chauffeurs.</p> : (
                  <StaffForm action={assignDriver.bind(null, b.id)} label="Assign a chauffeur" submit={b.status === "assigned" ? "Change chauffeur" : "Assign and tell everyone"} waiting="Saving">
                    <Choice id="driver" label="Chauffeur" wide placeholder="Choose" options={b.drivers.map((d) => ({
                      value: d.id, disabled: d.problem !== null, label: d.problem ? `${d.name} (${problems[d.problem] ?? "not available"})` : d.name,
                    }))} />
                  </StaffForm>
                )}
              </>
            )}
            {b.status === "assigned" && <div className="mt-8"><StaffForm action={moveJourney.bind(null, b.id, "in_progress")} label="Start the journey" submit="Mark as started" waiting="Saving"><p className="px-4 pt-2 sm:col-span-2">The chauffeur normally does this from their own page.</p></StaffForm></div>}
            {b.status === "in_progress" && <StaffForm action={moveJourney.bind(null, b.id, "completed")} label="Finish the journey" submit="Mark as finished" waiting="Saving"><p className="px-4 pt-2 sm:col-span-2">The chauffeur normally does this from their own page.</p></StaffForm>}
            {b.status !== "in_progress" && (
              <Fold title={b.status === "awaiting_payment" ? "Withdraw this offer" : "Cancel this booking"}>
                <StaffForm action={cancelBooking.bind(null, b.id)} label="Cancel" submit={b.status === "awaiting_payment" ? "Withdraw the offer" : "Cancel the booking"} waiting="Cancelling">
                  {paid > 0 ? <Field id="refund" label={`Send back (£). They paid ${money(paid)}`} required inputMode="decimal" autoComplete="off" placeholder="0 for nothing" wide /> : <input type="hidden" name="refund" value="0" />}
                  <Message id="cancel-message" label="Message to the customer (optional)" />
                  <Tick name="sure" label="I am sure. The customer will be told straight away, and this cannot be undone." required />
                </StaffForm>
              </Fold>
            )}
          </div>
        )}
      </div>
    </StaffShell>
  );
}
