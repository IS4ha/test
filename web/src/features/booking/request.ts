import { detailsSchema, type Draft, type Errors, extrasFor, journeySchema, londonToUtc, vehicleChoices, whyNot } from "./schema";
import { z } from "zod";
import { fleet } from "@/content/fleet";

const requestSchema = z.object({
  vehicle: z.enum(vehicleChoices, "Choose a car, or ask us to suggest one"),
  key: z.uuid(),
});

/**
 * Turns what the browser sent into a row for the database. Runs on the server.
 * Nothing about price, vehicle details or status is taken from the browser.
 */
export function readRequest(draft: unknown, key: unknown): { errors: Errors } | { row: Record<string, unknown> & { email: string } } {
  const input = (typeof draft === "object" && draft ? draft : {}) as Draft;
  const journey = journeySchema.safeParse(input);
  const details = detailsSchema.safeParse(input);
  const rest = requestSchema.safeParse({ vehicle: input.vehicle, key });
  if (!journey.success || !details.success || !rest.success) {
    const errors: Errors = {};
    for (const r of [journey, details, rest]) for (const i of r.error?.issues ?? []) errors[i.path.join(".")] ??= i.message;
    return { errors };
  }
  const j = journey.data;
  const d = details.data;
  const car = fleet.find((v) => v.slug === rest.data.vehicle);
  const problem = car && whyNot(car, j.passengers, j.luggage);
  if (problem) return { errors: { vehicle: problem } };
  const hourly = j.journeyType === "hourly";
  const allowed = extrasFor(j.journeyType).map((e) => e.value as string);
  return {
    row: {
      request_key: rest.data.key, journey_type: j.journeyType, pickup: j.pickup, stops: j.stops, destination: j.destination || null,
      pickup_at: londonToUtc(j.date, j.time)!.toISOString(), hours: hourly ? Number(j.hours) : null,
      flight: j.journeyType === "airport" && j.flight ? j.flight.toUpperCase() : null,
      return_at: !hourly && j.returnTrip === "yes" ? londonToUtc(j.returnDate, j.returnTime)!.toISOString() : null,
      passengers: j.passengers, luggage: j.luggage, vehicle_choice: rest.data.vehicle,
      extras: [...new Set(d.extras)].filter((e) => allowed.includes(e)), notes: d.notes.trim(), name: d.name, email: d.email, phone: d.phone,
    },
  };
}
