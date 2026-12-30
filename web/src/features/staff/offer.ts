import { z } from "zod";
import { londonToUtc } from "@/features/booking/schema";

/** "1,250" or "1250.50" as pence. Worked out from the digits, so nothing is lost to rounding. */
export function toPence(text: string): number | null {
  const m = /^£?\s*(\d{1,3}(?:,\d{3})+|\d{1,6})(?:\.(\d{1,2}))?$/.exec(text.trim());
  return m ? Number(m[1]!.replaceAll(",", "")) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}

const price = (missing: string) => z.string().transform((s, ctx) => {
  const p = toPence(s);
  if (p) return p;
  ctx.addIssue({ code: "custom", message: missing });
  return z.NEVER;
});
const moment = (what: string) => z.object({ date: z.string(), time: z.string() }).transform((v, ctx) => {
  const d = londonToUtc(v.date, v.time);
  if (d) return d;
  ctx.addIssue({ code: "custom", message: `Enter ${what}` });
  return z.NEVER;
});

const offerSchema = z.object({
  vehicle: z.uuid("Choose a car"),
  total: price("Enter the full price, like 250 or 250.50"),
  deposit: price("Enter the deposit, like 50 or 50.00"),
  busyUntil: moment("when the car is free again"),
  returnBusyUntil: moment("when the car is free again after the return").nullable(),
  hours: z.coerce.number().int().min(1).max(168),
  message: z.string().trim().max(1000, "Use 1,000 characters or fewer"),
}).refine((o) => o.deposit <= o.total, "The deposit cannot be more than the full price");

export function readOffer(form: FormData, hasReturn: boolean) {
  const get = (k: string) => String(form.get(k) ?? "");
  const result = offerSchema.safeParse({
    vehicle: get("vehicle"), total: get("total"), deposit: get("deposit"), hours: get("hours"), message: get("message"),
    busyUntil: { date: get("busyDate"), time: get("busyTime") },
    returnBusyUntil: hasReturn ? { date: get("returnBusyDate"), time: get("returnBusyTime") } : null,
  });
  return result.success ? { offer: result.data } : { problem: [...new Set(result.error.issues.map((i) => i.message))].join(". ") + "." };
}

export const vehicleSchema = z.object({
  id: z.uuid().or(z.literal("")).transform((s) => s || null),
  name: z.string().trim().min(2, "Enter a name").max(100),
  category: z.enum(["supercars", "luxury-suvs", "luxury-saloons"]),
  passengers: z.coerce.number().int().min(1).max(8),
  cases: z.coerce.number().int().min(0).max(12),
  licence_number: z.string().trim().max(50),
  status: z.enum(["draft", "published", "retired"]),
  is_demo: z.literal("on").optional().transform(Boolean),
});
