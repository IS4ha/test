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
export type JourneyType = (typeof journeyTypes)[number]["value"];
const journeyValues = journeyTypes.map((j) => j.value) as [JourneyType, ...JourneyType[]];

/** Drafts until the owner confirms what is offered. */
export const extras = [
  { value: "meet-inside", label: "Meet me inside the terminal", for: ["airport"] },
  { value: "ribbons", label: "Ribbons on the car", for: ["wedding"] },
  { value: "photos", label: "Time for photographs", for: ["wedding", "occasion"] },
  { value: "surprise", label: "It is a surprise, so only contact me", for: ["wedding", "occasion"] },
  { value: "child-seat", label: "A child seat", for: null },
  { value: "step-help", label: "Help getting in and out", for: null },
  { value: "someone-else", label: "I am booking for someone else", for: null },
] as const satisfies readonly { value: string; label: string; for: readonly JourneyType[] | null }[];

export const extrasFor = (journeyType: string) =>
  extras.filter((e) => e.for === null || (e.for as readonly string[]).includes(journeyType));

export const MAX_STOPS = 3;
export const vehicleChoices = ["supercars", "luxury-suvs", "luxury-saloons", "advise"] as const;

/* ---------- UK time ---------- */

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

/**
 * The exact moment of a UK date and time, or null if that time never happens
 * (the hour skipped when the clocks go forward). When the clocks go back and
 * an hour happens twice, the first one is used.
 */
export function londonToUtc(date: string, time: string): Date | null {
  const wall = `${date}T${time}`;
  const guess = Date.parse(`${wall}:00Z`);
  if (Number.isNaN(guess)) return null;
  for (const hoursAhead of [1, 0]) {
    const moment = new Date(guess - hoursAhead * 3_600_000);
    if (londonNow(moment) === wall) return moment;
  }
  return null;
}

/** True for a day that exists. "2027-02-30" does not. */
function isRealDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/* ---------- The form ---------- */

const address = (missing: string) => z.string().trim().min(3, missing).max(200, "Use 200 characters or fewer");
const count = (min: number, max: number, missing: string, tooMany: string) =>
  z.string().regex(/^\d+$/, missing).transform(Number).pipe(z.number().min(min, missing).max(max, tooMany));

/**
 * Step one. The browser uses these rules for quick help; the server will run
 * the same rules again when requests go live.
 */
export const journeySchema = z
  .object({
    journeyType: z.enum(journeyValues, "Choose a journey type"),
    pickup: address("Enter where we should collect you"),
    stops: z.array(address("Enter the stop, or remove it")).max(MAX_STOPS),
    destination: z.string().trim().max(200, "Use 200 characters or fewer"),
    date: z.string().refine(isRealDate, "Choose a date"),
    time: z.string().refine(isTime, "Choose a time"),
    hours: z.string(),
    flight: z.string().trim(),
    returnTrip: z.enum(["no", "yes"]),
    returnDate: z.string(),
    returnTime: z.string(),
    passengers: count(1, 8, "Choose how many passengers", "For more than 8, please contact us"),
    luggage: count(0, 8, "Choose how many cases", "For more than 8 cases, please contact us"),
  })
  .superRefine((v, ctx) => {
    const say = (field: string, message: string) => ctx.addIssue({ code: "custom", path: [field], message });
    const hourly = v.journeyType === "hourly";

    if (!hourly && v.destination.length < 3) say("destination", "Enter where you are going");
    if (hourly && !/^([2-9]|1[0-2])$/.test(v.hours)) say("hours", "Choose between 2 and 12 hours");
    if (v.journeyType === "airport" && v.flight && !/^[a-z0-9]{2}\s?\d{1,4}[a-z]?$/i.test(v.flight)) {
      say("flight", "Use a flight number like BA123, or leave this empty");
    }

    // Compare exact moments, not clock readings: one hour happens twice when the clocks go back.
    const checkMoment = (dateField: string, timeField: string, date: string, time: string, after: Date, early: string) => {
      const moment = londonToUtc(date, time);
      if (!moment) return say(timeField, "The clocks go forward in that hour. Choose another time");
      if (moment > after) return;
      if (date < londonNow(after).slice(0, 10)) say(dateField, early);
      else say(timeField, early.replace("date", "time"));
    };
    if (isRealDate(v.date) && isTime(v.time)) {
      checkMoment("date", "time", v.date, v.time, new Date(), "Choose a date later than now");
    } else if (isRealDate(v.date) && v.date < londonNow().slice(0, 10)) {
      say("date", "Choose a date later than now");
    }
    if (!hourly && v.returnTrip === "yes") {
      if (!isRealDate(v.returnDate)) say("returnDate", "Choose a return date");
      if (!isTime(v.returnTime)) say("returnTime", "Choose a return time");
      const outward = isRealDate(v.date) && isTime(v.time) ? londonToUtc(v.date, v.time) : null;
      if (outward && isRealDate(v.returnDate) && isTime(v.returnTime)) {
        checkMoment("returnDate", "returnTime", v.returnDate, v.returnTime, outward, "Choose a date after the first journey");
      }
    }
  });

export const detailsSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100, "Use 100 characters or fewer"),
  email: z.email("Enter an email address like name@example.com").max(254, "Use a shorter email address"),
  phone: z.string().trim().refine((s) => /^\+?[\d\s()-]+$/.test(s) && /^\d{10,15}$/.test(s.replace(/\D/g, "")), "Enter a phone number with its area code"),
  notes: z.string().max(1000, "Use 1,000 characters or fewer"),
  extras: z.array(z.enum(extras.map((e) => e.value) as [string, ...string[]])),
});

export type Draft = {
  journeyType: string; pickup: string; stops: string[]; destination: string;
  date: string; time: string; hours: string; flight: string;
  returnTrip: string; returnDate: string; returnTime: string;
  passengers: string; luggage: string; vehicle: string;
  extras: string[]; notes: string; name: string; email: string; phone: string;
};
/** The answers that are plain text, not lists. */
export type TextField = Exclude<keyof Draft, "stops" | "extras">;
/** Keys are field names, or "stops.0" for the first stop. */
export type Errors = Record<string, string>;

export const emptyDraft: Draft = {
  journeyType: "one-way", pickup: "", stops: [], destination: "",
  date: "", time: "", hours: "4", flight: "",
  returnTrip: "no", returnDate: "", returnTime: "",
  passengers: "1", luggage: "0", vehicle: "",
  extras: [], notes: "", name: "", email: "", phone: "",
};

function check(schema: z.ZodType, draft: Draft): Errors {
  const result = schema.safeParse(draft);
  if (result.success) return {};
  const errors: Errors = {};
  for (const issue of result.error.issues) errors[issue.path.join(".")] ??= issue.message;
  return errors;
}
export const checkJourney = (draft: Draft) => check(journeySchema, draft);
export const checkDetails = (draft: Draft) => check(detailsSchema, draft);

type Capacity = { passengers: number; cases: number };

/** Why a vehicle cannot take this group, or null when it can. */
export function whyNot(vehicle: Capacity, passengers: number, cases: number): string | null {
  if (passengers > vehicle.passengers) {
    return vehicle.passengers === 1
      ? `Carries 1 passenger, and you are ${passengers}`
      : `Carries up to ${vehicle.passengers} passengers, and you are ${passengers}`;
  }
  if (cases > vehicle.cases) {
    const yours = cases === 1 ? "1 large case" : `${cases} large cases`;
    return vehicle.cases === 0 ? `Has room for a soft bag, not ${yours}` : `Fits ${vehicle.cases} large cases, and you have ${cases}`;
  }
  return null;
}
