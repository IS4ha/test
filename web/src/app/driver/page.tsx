import { extras } from "@/features/booking/schema";
import { Rows } from "@/features/booking/summary";
import { journeyRows, ukTime } from "@/features/booking/words";
import { moveJourney } from "@/features/staff/actions";
import { StaffForm } from "@/features/staff/form";
import { Fold, StaffShell } from "@/features/staff/shell";
import { db } from "@/server/db";
import { requireDriver } from "@/server/staff";

const place = "inline-flex min-h-11 items-center underline decoration-gold underline-offset-4 [overflow-wrap:anywhere]";
const mapLink = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;

/** Made for a phone held in one hand: the next journey first, with one large button. */
export default async function DriverPage() {
  const driver = await requireDriver();
  const jobs = await db.driverJobs(driver.id);
  const open = jobs.filter((j) => j.status !== "completed").sort((a, b) => Number(b.status === "in_progress") - Number(a.status === "in_progress"));
  const now = new Date();
  const done = jobs.filter((j) => j.status === "completed");
  return (
    <StaffShell title={open.length === 0 ? "No journeys yet" : open.length === 1 ? "1 journey" : `${open.length} journeys`} role={driver.role}>
      {open.length === 0 && <p className="text-mist">You will get an email when the office gives you one.</p>}
      <ol className="grid gap-6 lg:grid-cols-2">
        {open.map((j) => {
          const started = j.status === "in_progress";
          const waiting = started && j.return_at !== null && j.return_at > now;
          const wishes = extras.filter((e) => j.extras.includes(e.value)).map((e) => e.label).join(", ");
          const stops = [j.pickup, ...j.stops, ...(j.destination ? [j.destination] : [])];
          return (
            <li key={j.id} className={`min-w-0 border p-5 sm:p-7 ${started ? "border-gold" : "border-graphite"}`}>
              {started && <p className="mb-2 font-semibold text-gold">On the road now</p>}
              <h2 className="text-3xl">{ukTime(j.pickup_at)}</h2>
              <p className="mt-2 text-mist">{j.vehicle_name}{j.registration && `, ${j.registration}`}</p>
              <ol className="mt-4" aria-label="Places">
                {stops.map((s, i) => <li key={i}><a href={mapLink(s)} target="_blank" rel="noreferrer" className={place}>{s}<span className="sr-only"> (opens Google Maps)</span></a></li>)}
              </ol>
              <p className="mt-4 text-lg font-semibold [overflow-wrap:anywhere]">{j.name}</p>
              <a href={`tel:${j.phone.replace(/[^\d+]/g, "")}`} className={place}>Call {j.phone}</a>
              {(j.notes || wishes) && <p className="mt-4 border-l-2 border-gold pl-4 whitespace-pre-line [overflow-wrap:anywhere]">{[wishes, j.notes].filter(Boolean).join("\n")}</p>}
              <Fold title="All details" label={`of ${j.reference}`}><Rows rows={[["Reference", j.reference], ...journeyRows(j)]} /></Fold>
              <div className="mt-5">
                {waiting ? <p className="border-l-2 border-gold pl-4">Return pickup: {ukTime(j.return_at!)}. You can finish here once that time comes.</p> : <StaffForm action={moveJourney.bind(null, j.id, started ? "completed" : "in_progress")} label={`${started ? "Finish" : "Start"} ${j.reference}`} submit={started ? "Finish journey" : "Start journey"} waiting="Saving">
                  <p className="px-1 sm:col-span-2">{started ? "Press when everyone is out and has their bags." : "Press when you set off for the pickup."}</p>
                </StaffForm>}
              </div>
            </li>
          );
        })}
      </ol>
      {done.length > 0 && <><h2 className="mt-12 text-2xl">Finished</h2><ul className="mt-3 text-mist">{done.map((j) => <li key={j.id} className="py-1">{ukTime(j.pickup_at)}, {j.reference}</li>)}</ul></>}
    </StaffShell>
  );
}
