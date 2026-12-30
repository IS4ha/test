import { londonNow } from "@/features/booking/schema";
import { ukTime } from "@/features/booking/words";
import { blockTime, unblockTime } from "./actions";
import { Field, StaffForm } from "./form";
import { Fold } from "./shell";

type Block = { id: string; from: Date; until: Date; note: string };

/** Servicing for a car, or time off for a chauffeur. No journey can be given to them in those hours. */
export function TimeOff({ kind, id, name, blocks }: { kind: "vehicle" | "driver"; id: string; name: string; blocks: Block[] }) {
  const today = londonNow().slice(0, 10);
  const p = `${id}-off`;
  return (
    <>
      {blocks.length > 0 && (
        <ul className="mt-2">
          {blocks.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-4 text-mist">
              <span>Away {ukTime(b.from)} to {ukTime(b.until)}{b.note && `: ${b.note}`}</span>
              <form action={unblockTime.bind(null, kind, b.id)}><button type="submit" className="min-h-11 underline decoration-gold underline-offset-4">Remove<span className="sr-only"> this time for {name}</span></button></form>
            </li>
          ))}
        </ul>
      )}
      <Fold title={kind === "vehicle" ? "Block out time" : "Add time off"} label={`for ${name}`}>
        <StaffForm action={blockTime.bind(null, kind, id)} label={`${kind === "vehicle" ? "Block out" : "Time off for"} ${name}`} submit="Save these hours" waiting="Saving">
          <Field id={`${p}-from-date`} name="fromDate" label="From: date" type="date" required defaultValue={today} />
          <Field id={`${p}-from-time`} name="fromTime" label="Time" type="time" required defaultValue="09:00" />
          <Field id={`${p}-until-date`} name="untilDate" label="Until: date" type="date" required defaultValue={today} />
          <Field id={`${p}-until-time`} name="untilTime" label="Time" type="time" required defaultValue="17:00" />
          <Field id={`${p}-note`} name="note" label="Note for the office (optional)" maxLength={200} wide />
        </StaffForm>
      </Fold>
    </>
  );
}
