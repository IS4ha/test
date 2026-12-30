import { notFound } from "next/navigation";
import { z } from "zod";
import { FieldBox } from "@/features/booking/fields";
import { extras, londonNow } from "@/features/booking/schema";
import { Rows } from "@/features/booking/summary";
import { categoryName, journeyRows, money, ukTime } from "@/features/booking/words";
import { declineRequest, sendOffer } from "@/features/staff/actions";
import { StaffForm } from "@/features/staff/form";
import { StaffShell } from "@/features/staff/shell";
import { field, statusNames } from "@/features/staff/styles";
import { db } from "@/server/db";
import { requireStaff } from "@/server/staff";

const paymentNames = { paid: "Paid", refund_due: "Being returned by Stripe", refunded: "Returned to the customer", refund_failed: "REFUND FAILED. Return it in Stripe" };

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
    ["Car", b.vehicle_name ?? ""], ["Total", money(b.total_pence)], ["Deposit", money(b.deposit_pence!)], ["Pay by", ukTime(b.offer_expires_at!)], ["Message", b.staff_message],
  ] : [];

  return (
    <StaffShell title={b.reference}>
      <p className="text-xl text-gold">{statusNames[b.status]}</p>
      <div className="mt-8 grid items-start gap-12 lg:grid-cols-2">
        <div className="min-w-0">
          <h2 className="text-2xl">Journey</h2>
          <Rows rows={request.filter(([, v]) => v)} className="mt-2" />
          <h2 className="mt-8 text-2xl">Customer</h2>
          <Rows rows={[["Name", b.name], ["Email", b.email], ["Phone", b.phone]]} className="mt-2" />
          {offer.length > 0 && <><h2 className="mt-8 text-2xl">Your offer</h2><Rows rows={offer.filter(([, v]) => v)} className="mt-2" /></>}
          {b.payments.length > 0 && <><h2 className="mt-8 text-2xl">Payments</h2><Rows rows={b.payments.map((p) => [money(p.amount_pence), `${paymentNames[p.status]}, ${ukTime(p.at)}`])} className="mt-2" /></>}
          <h2 className="mt-8 text-2xl">History</h2>
          <ul className="mt-2">{b.events.map((e, i) => <li key={i} className="py-1 text-mist">{ukTime(e.at)}: {e.to === "requested" ? "Request sent" : statusNames[e.to]}{e.by_staff && ", by staff"}</li>)}</ul>
        </div>

        {b.status === "requested" && (
          <div className="min-w-0">
            <h2 className="mb-4 text-2xl">Offer a car</h2>
            {cars.length === 0 ? <p className="text-mist">There is no car that can be booked. Add one under Cars, publish it, and untick “example only”.</p> : (
              <StaffForm action={sendOffer.bind(null, b.id)} label="Offer a car" submit="Send the offer" waiting="Sending">
                <FieldBox id="vehicle" label="Car" className="sm:col-span-2">
                  <select id="vehicle" name="vehicle" required defaultValue="" className={field}>
                    <option value="" disabled>Choose</option>
                    {cars.map((v) => {
                      const small = v.passengers < b.passengers || v.cases < b.luggage;
                      return <option key={v.id} value={v.id} disabled={small}>{v.name}{small ? " (too small)" : ""}</option>;
                    })}
                  </select>
                </FieldBox>
                <FieldBox id="total" label="Full price (£)"><input id="total" name="total" required inputMode="decimal" autoComplete="off" className={field} /></FieldBox>
                <FieldBox id="deposit" label="To pay now (£)"><input id="deposit" name="deposit" required inputMode="decimal" autoComplete="off" className={field} /></FieldBox>
                <FieldBox id="busyDate" label={b.return_at ? "Free after the first journey: date" : "Car is free again: date"}><input id="busyDate" name="busyDate" type="date" required defaultValue={finish?.slice(0, 10) ?? day} className={field} /></FieldBox>
                <FieldBox id="busyTime" label="Time"><input id="busyTime" name="busyTime" type="time" required defaultValue={finish?.slice(11)} className={field} /></FieldBox>
                {b.return_at && <>
                  <FieldBox id="returnBusyDate" label="Free after the return: date"><input id="returnBusyDate" name="returnBusyDate" type="date" required defaultValue={londonNow(b.return_at).slice(0, 10)} className={field} /></FieldBox>
                  <FieldBox id="returnBusyTime" label="Time"><input id="returnBusyTime" name="returnBusyTime" type="time" required className={field} /></FieldBox>
                </>}
                <FieldBox id="hours" label="Hold the car for" className="sm:col-span-2">
                  <select id="hours" name="hours" defaultValue="24" className={field}>{[[2, "2 hours"], [6, "6 hours"], [12, "12 hours"], [24, "1 day"], [48, "2 days"], [72, "3 days"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                </FieldBox>
                <FieldBox id="message" label="Message to the customer (optional)" className="sm:col-span-2"><textarea id="message" name="message" rows={3} maxLength={1000} className={field} /></FieldBox>
              </StaffForm>
            )}
            <details className="mt-8">
              <summary className="inline-flex min-h-11 items-center underline decoration-gold underline-offset-4">Decline this request</summary>
              <div className="mt-3">
                <StaffForm action={declineRequest.bind(null, b.id)} label="Decline" submit="Decline and tell the customer" waiting="Sending">
                  <FieldBox id="decline-message" label="Message to the customer (optional)" className="sm:col-span-2"><textarea id="decline-message" name="message" rows={3} maxLength={1000} className={field} /></FieldBox>
                </StaffForm>
              </div>
            </details>
          </div>
        )}
      </div>
    </StaffShell>
  );
}
