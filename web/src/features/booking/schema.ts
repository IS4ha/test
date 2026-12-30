import { z } from "zod";

export const journeyTypes = [
  { value: "one-way", label: "One way" },
  { value: "airport", label: "Airport transfer" },
  { value: "corporate", label: "Corporate travel" },
  { value: "wedding", label: "Wedding" },
  { value: "occasion", label: "Special occasion" },
  { value: "hourly", label: "Hourly hire" },
  { value: "long-distance", label: "Long journey" },
] as const;

const values = journeyTypes.map((j) => j.value) as [string, ...string[]];

/** Wall-clock time in the UK, as "2026-12-30T21:05". Sorts as text. */
export function londonNow(now = new Date()): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(now).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** True for a day that exists. "2027-02-30" does not. */
function isRealDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/**
 * The journey part of a booking request. The browser uses it for quick help;
 * the server will run the same rules again when requests go live.
 */
export const journeySchema = z
  .object({
    pickup: z.string().trim().min(3, "Enter where we should collect you").max(200, "Use 200 characters or fewer"),
    destination: z.string().trim().min(3, "Enter where you are going").max(200, "Use 200 characters or fewer"),
    date: z.string().refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && isRealDate(s), "Choose a date"),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time"),
    passengers: z.coerce.number("Choose how many passengers").int("Choose how many passengers").min(1, "Choose how many passengers").max(8, "For more than 8, please contact us"),
    journeyType: z.enum(values, "Choose a journey type"),
  })
  .superRefine((v, ctx) => {
    if (!isRealDate(v.date)) return;
    const now = londonNow();
    if (v.date < now.slice(0, 10)) {
      ctx.addIssue({ code: "custom", path: ["date"], message: "Choose a date in the future" });
    } else if (`${v.date}T${v.time}` <= now) {
      ctx.addIssue({ code: "custom", path: ["time"], message: "Choose a time later than now" });
    }
  });

export const fields = ["pickup", "destination", "date", "time", "passengers", "journeyType"] as const;
export type Field = (typeof fields)[number];
export type Draft = Record<Field, string>;
export type Errors = Partial<Record<Field, string>>;

export const emptyDraft: Draft = {
  pickup: "", destination: "", date: "", time: "", passengers: "1", journeyType: "one-way",
};

export function checkJourney(draft: Draft): Errors {
  const result = journeySchema.safeParse(draft);
  if (result.success) return {};
  const errors: Errors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as Field;
    errors[key] ??= issue.message;
  }
  return errors;
}

/** Why a vehicle cannot take this group, or null when it can. */
export function whyNot(vehicle: { passengers: number }, passengers: number): string | null {
  if (passengers <= vehicle.passengers) return null;
  return vehicle.passengers === 1
    ? `Carries 1 passenger, and you are ${passengers}`
    : `Carries up to ${vehicle.passengers} passengers, and you are ${passengers}`;
}
