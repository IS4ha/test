import { fleet } from "@/content/fleet";
import { type Draft, extras, extrasFor, journeyTypes } from "./schema";

const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function when(date: string, time: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return [Number.isNaN(d.getTime()) ? "" : day.format(d), time].filter(Boolean).join(", ");
}

/** The request in words. Empty answers are left out. */
export function describe(d: Draft) {
  const hourly = d.journeyType === "hourly";
  const allowed = extrasFor(d.journeyType).map((e) => e.value as string);
  const journey: [string, string][] = [
    ["Type", journeyTypes.find((j) => j.value === d.journeyType)?.label ?? ""],
    ["Pickup", d.pickup.trim()],
    ...d.stops.map((s, i): [string, string] => [`Stop ${i + 1}`, s.trim()]),
    [hourly ? "Finish" : "Destination", d.destination.trim()],
    ["When", when(d.date, d.time)],
    ["For", hourly ? `${d.hours} hours` : ""],
    ["Flight", d.journeyType === "airport" ? d.flight.trim().toUpperCase() : ""],
    ["Return", !hourly && d.returnTrip === "yes" ? when(d.returnDate, d.returnTime) : ""],
    ["Passengers", d.passengers],
    ["Large cases", d.luggage === "0" ? "None" : d.luggage],
  ];
  const vehicle: [string, string][] = [
    ["Vehicle", d.vehicle === "advise" ? "Suggest something for me" : fleet.find((v) => v.slug === d.vehicle)?.category ?? ""],
  ];
  const arrange: [string, string][] = [
    ["To arrange", extras.filter((e) => allowed.includes(e.value) && d.extras.includes(e.value)).map((e) => e.label).join(", ")],
    ["Notes", d.notes.trim()],
  ];
  const contact: [string, string][] = [["Name", d.name.trim()], ["Email", d.email.trim()], ["Phone", d.phone.trim()]];
  const filled = (rows: [string, string][]) => rows.filter(([, v]) => v);
  return { journey: filled(journey), vehicle: filled(vehicle), arrange: filled(arrange), contact: filled(contact) };
}

export function Rows({ rows, className = "" }: { rows: [string, string][]; className?: string }) {
  return (
    <dl className={className}>
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-4 py-2">
          <dt className="text-ash">{k}</dt>
          <dd className="font-medium whitespace-pre-line [overflow-wrap:anywhere]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
