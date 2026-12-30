"use client";

import { useSyncExternalStore } from "react";
import { Icon, type IconName } from "@/components/icons";
import { setDraft, useDraft } from "./draft";
import { type Errors, type Field, journeyTypes, londonNow } from "./schema";

const noop = () => () => {};
/** Today in the UK. Empty until the page is live, so the server and browser agree. */
const useToday = () => useSyncExternalStore(noop, () => londonNow().slice(0, 10), () => "");

const info: Record<Field, { label: string; icon: IconName; hint?: string }> = {
  pickup: { label: "Pickup", icon: "pin", hint: "Address or airport" },
  destination: { label: "Destination", icon: "pin", hint: "Address or airport" },
  date: { label: "Date", icon: "calendar" },
  time: { label: "Time", icon: "clock" },
  passengers: { label: "Passengers", icon: "people" },
  journeyType: { label: "Journey type", icon: "route" },
};

export function JourneyField({ field, errors, idPrefix, className = "" }: {
  field: Field; errors: Errors; idPrefix: string; className?: string;
}) {
  const draft = useDraft();
  const today = useToday();
  const { label, icon, hint } = info[field];
  const id = `${idPrefix}-${field}`;
  const error = errors[field];
  const common = {
    id,
    name: field,
    value: draft[field],
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
    className: "w-full min-w-0 truncate bg-transparent py-1 text-base font-medium text-obsidian outline-none placeholder:font-normal placeholder:text-ink-soft",
  };
  const change = (e: { target: { value: string } }) => setDraft(field, e.target.value);

  return (
    <div className={`relative min-w-0 ${className}`}>
      <div className={`flex min-h-[4.5rem] items-center gap-3 border-b px-4 py-2 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-obsidian ${error ? "border-error-light" : "border-obsidian/20"}`}>
        <Icon name={icon} className="text-obsidian" />
        <div className="min-w-0 grow">
          <label htmlFor={id} className="block text-[0.8125rem] leading-tight font-semibold text-ink-soft">{label}</label>
          {field === "passengers" ? (
            <select {...common} onChange={change}>
              {Array.from({ length: 8 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
            </select>
          ) : field === "journeyType" ? (
            <select {...common} onChange={change}>
              {journeyTypes.map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}
            </select>
          ) : field === "date" || field === "time" ? (
            <input {...common} type={field} min={field === "date" ? today || undefined : undefined} onChange={change} />
          ) : (
            <input {...common} type="text" placeholder={hint} autoComplete="off" maxLength={200} onChange={change} />
          )}
        </div>
      </div>
      {error && <p id={`${id}-error`} className="px-4 pt-1.5 pb-2 text-sm font-medium text-error-light">{error}</p>}
    </div>
  );
}

/** Moves to the first field that needs attention. */
export function focusFirstError(idPrefix: string, errors: Errors) {
  const first = Object.keys(info).find((f) => errors[f as Field]);
  if (first) document.getElementById(`${idPrefix}-${first}`)?.focus();
}
