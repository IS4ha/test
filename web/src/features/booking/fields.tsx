"use client";

import { type ReactNode, useSyncExternalStore } from "react";
import { Icon, type IconName } from "@/components/icons";
import { setDraft, useDraft } from "./draft";
import { type Errors, journeyTypes, londonNow, type TextField } from "./schema";

const noop = () => () => {};
/** Today in the UK. Empty until the page is live, so the server and browser agree. */
export const useToday = () => useSyncExternalStore(noop, () => londonNow().slice(0, 10), () => "");

const inputClass = "w-full min-w-0 bg-transparent py-1 text-base font-medium text-obsidian outline-none placeholder:font-normal placeholder:text-ink-soft";

/** An ivory box with a visible label, an icon, and room for an explanation. */
export function FieldBox({ id, label, icon, error, action, className = "", children }: {
  id: string; label: string; icon?: IconName; error?: string; action?: ReactNode; className?: string; children: ReactNode;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className={`flex min-h-[4.5rem] items-center gap-3 border-b px-4 py-2 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-obsidian ${error ? "border-error-light" : "border-obsidian/20"}`}>
        {icon && <Icon name={icon} className="text-obsidian" />}
        <div className="min-w-0 grow">
          <label htmlFor={id} className="block text-[0.8125rem] leading-tight font-semibold text-ink-soft">{label}</label>
          {children}
        </div>
        {action}
      </div>
      {error && <p id={`${id}-error`} className="added px-4 pt-1.5 pb-2 text-sm font-medium text-error-light">{error}</p>}
    </div>
  );
}

type FieldInfo = {
  label: string; icon: IconName; type?: "text" | "date" | "time" | "email" | "tel"; placeholder?: string;
  options?: readonly { value: string; label: string }[]; autoComplete?: string;
};
const numbers = (from: number, to: number, word = "") =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: `${from + i}${word}` }));

const info: Partial<Record<TextField, FieldInfo>> = {
  journeyType: { label: "Journey type", icon: "route", options: journeyTypes },
  pickup: { label: "Pickup", icon: "pin", placeholder: "Address or airport" },
  destination: { label: "Destination", icon: "pin", placeholder: "Address or airport" },
  date: { label: "Date", icon: "calendar", type: "date" },
  time: { label: "Time", icon: "clock", type: "time" },
  hours: { label: "For how long", icon: "clock", options: numbers(2, 12, " hours") },
  flight: { label: "Flight number (optional)", icon: "plane", placeholder: "For example BA123" },
  returnDate: { label: "Return date", icon: "calendar", type: "date" },
  returnTime: { label: "Return time", icon: "clock", type: "time" },
  passengers: { label: "Passengers", icon: "people", options: numbers(1, 8) },
  luggage: { label: "Large cases", icon: "bag", options: [{ value: "0", label: "None" }, ...numbers(1, 8)] },
  name: { label: "Full name", icon: "people", autoComplete: "name" },
  email: { label: "Email", icon: "mail", type: "email", autoComplete: "email" },
  phone: { label: "Phone", icon: "phone", type: "tel", autoComplete: "tel" },
};

export function DraftField({ field, errors, idPrefix, label, className, onLeave }: {
  field: TextField; errors: Errors; idPrefix: string; label?: string; className?: string; onLeave?: (field: string) => void;
}) {
  const draft = useDraft();
  const today = useToday();
  const { label: usual, icon, type = "text", placeholder, options, autoComplete = "off" } = info[field]!;
  const id = `${idPrefix}-${field}`;
  const error = errors[field];
  const common = {
    id, name: field, value: draft[field],
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
    onChange: (e: { target: { value: string } }) => setDraft({ [field]: e.target.value }),
    // Only judge an answer once there is one.
    onBlur: () => { if (draft[field]) onLeave?.(field); },
  };
  return (
    <FieldBox id={id} label={label ?? usual} icon={icon} error={error} className={className}>
      {options ? (
        <select {...common} className={inputClass}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <input {...common} type={type} placeholder={placeholder} autoComplete={autoComplete} maxLength={type === "date" || type === "time" ? undefined : 254}
          min={type === "date" ? (field === "returnDate" && draft.date) || today || undefined : undefined} className={`${inputClass} truncate`} />
      )}
    </FieldBox>
  );
}

export function StopField({ index, errors, idPrefix, onLeave }: { index: number; errors: Errors; idPrefix: string; onLeave?: (field: string) => void }) {
  const { stops } = useDraft();
  const id = `${idPrefix}-stops.${index}`;
  const error = errors[`stops.${index}`];
  return (
    <FieldBox id={id} label={`Stop ${index + 1}`} icon="pin" error={error} className="added sm:col-span-2"
      action={
        <button type="button" aria-label={`Remove stop ${index + 1}`} onClick={() => setDraft({ stops: stops.filter((_, i) => i !== index) })}
          className="-mr-2 inline-flex size-11 items-center justify-center"><Icon name="close" size={18} /></button>
      }>
      <input id={id} type="text" value={stops[index]} placeholder="Address" autoComplete="off" maxLength={200}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
        onBlur={() => stops[index] && onLeave?.(`stops.${index}`)}
        onChange={(e) => setDraft({ stops: stops.map((s, i) => (i === index ? e.target.value : s)) })} className={`${inputClass} truncate`} />
    </FieldBox>
  );
}

/** Moves to the first field on the page that needs attention. */
export function focusFirstError(idPrefix: string, errors: Errors) {
  const ids = new Set(Object.keys(errors).map((f) => `${idPrefix}-${f}`));
  const first = [...document.querySelectorAll<HTMLElement>("input, select, textarea")].find((el) => ids.has(el.id));
  first?.focus();
  return Boolean(first);
}
