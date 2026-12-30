import { fleet } from "@/content/fleet";
import { journeyTypes } from "./schema";

const long = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/London" });
const pounds = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

/** A stored moment, as the clock in the UK shows it. */
export const ukTime = (d: Date) => long.format(d).replace(" at ", ", ");
/** 12500 is £125, and 12550 is £125.50. */
export const money = (pence: number) => pounds.format(pence / 100).replace(/\.00$/, "");
export const journeyName = (type: string) => journeyTypes.find((j) => j.value === type)?.label ?? type;
export const categoryName = (slug: string) => (slug === "advise" ? "Suggest something" : fleet.find((v) => v.slug === slug)?.category ?? slug);

export function journeyRows(b: {
  journey_type: string; pickup: string; stops: string[]; destination: string | null; pickup_at: Date; hours: number | null;
  flight: string | null; return_at: Date | null; passengers: number; luggage: number;
}): [string, string][] {
  return ([
    ["Type", journeyName(b.journey_type)], ["Pickup", b.pickup], ...b.stops.map((s, i) => [`Stop ${i + 1}`, s] as [string, string]),
    [b.hours ? "Finish" : "Destination", b.destination ?? ""], ["When", ukTime(b.pickup_at)], ["For", b.hours ? `${b.hours} hours` : ""],
    ["Flight", b.flight ?? ""], ["Return", b.return_at ? ukTime(b.return_at) : ""], ["Passengers", String(b.passengers)], ["Large cases", b.luggage ? String(b.luggage) : "None"],
  ] as [string, string][]).filter(([, v]) => v);
}
