import { money, ukTime } from "@/features/booking/words";
import { StaffShell } from "@/features/staff/shell";
import { statusNames } from "@/features/staff/styles";
import { db } from "@/server/db";
import { requirePartner } from "@/server/staff";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const ends = (d: string | null) => (d ? day.format(new Date(`${d}T00:00:00Z`)) : "not given yet");

export default async function PartnerPage() {
  const user = await requirePartner();
  const p = await db.partnerView(user.id);
  const sum = (done: boolean) => money(p.journeys.filter((j) => (j.status === "completed") === done).reduce((t, j) => t + j.share_pence, 0));
  return (
    <StaffShell title={p.name} role={user.role}>
      <dl className="grid gap-6 sm:grid-cols-3">
        {[["Earned from finished journeys", sum(true)], ["Still to come", sum(false)], ["Your share of each price", `${p.share_bp / 100}%`]].map(([k, v]) => (
          <div key={k} className="border-t border-gold pt-3"><dt className="text-ash">{k}</dt><dd className="mt-1 font-display text-4xl font-light">{v}</dd></div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-ash">Journeys from the last 12 months. This shows what each journey earns, not what has been paid to you.</p>
      <h2 className="mt-12 mb-4 text-3xl">Journeys</h2>
      {p.journeys.length === 0 && <p className="text-mist">Journeys in your cars will appear here once a chauffeur is assigned.</p>}
      <ul>
        {p.journeys.map((j) => (
          <li key={j.reference} className="grid gap-1 border-t border-graphite py-4 last:border-b sm:grid-cols-[14rem_1fr_7rem] sm:gap-6">
            <span className="font-semibold">{ukTime(j.pickup_at)}</span>
            <span className="[overflow-wrap:anywhere]">{j.vehicle_name}<span className="block text-sm text-ash">{j.reference}, {statusNames[j.status]}{j.driver_name && `, driven by ${j.driver_name}`}</span></span>
            <span className="sm:text-right">{money(j.share_pence)}</span>
          </li>
        ))}
      </ul>
      <h2 className="mt-12 mb-4 text-3xl">Your cars</h2>
      {p.vehicles.length === 0 && <p className="text-mist">No cars are linked to you yet.</p>}
      <ul>
        {p.vehicles.map((v, i) => <li key={i} className="border-t border-graphite py-4 last:border-b"><span className="font-semibold">{v.name}</span>{v.registration && `, ${v.registration}`}<span className="block text-sm text-ash">Licence ends {ends(v.licence_expires)}. Insurance ends {ends(v.insurance_expires)}.</span></li>)}
      </ul>
    </StaffShell>
  );
}
