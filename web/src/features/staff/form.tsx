"use client";

import { type InputHTMLAttributes, type ReactNode, useActionState, useEffect, useRef } from "react";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "./actions";
import { field } from "./styles";
import { FieldBox } from "@/features/booking/fields";

/** An ivory form that keeps what was typed when something needs correcting. */
export function StaffForm({ action, label, submit, waiting, children }: {
  action: (state: FormState, form: FormData) => Promise<FormState>; label: string; submit: string; waiting: string; children: ReactNode;
}) {
  const [state, run] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  const typed = useRef<FormData | null>(null);
  useEffect(() => {
    // React clears a form after its action. Put the answers back if it was refused.
    if (!state.problem || !typed.current || !form.current) return;
    for (const el of form.current.elements) {
      if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = typed.current.getAll(el.name).includes(el.value);
      else if ((el instanceof HTMLInputElement && !["password", "hidden"].includes(el.type)) || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
        const v = typed.current.get(el.name);
        if (typeof v === "string") el.value = v;
      }
    }
  }, [state]);
  return (
    <form ref={form} action={(data) => { typed.current = data; run(data); }} aria-label={label} className="on-ivory grid items-start gap-x-3 bg-ivory p-3 text-obsidian sm:grid-cols-2 sm:p-5">
      {children}
      <div className="mt-4 px-1 sm:col-span-2">
        <p role="status" className={state.done ? "mb-4 font-medium" : ""}>{state.done}</p>
        <p role="alert" className={state.problem ? "mb-4 font-medium text-error-light" : ""}>{state.problem}</p>
        <SubmitButton waiting={waiting} className="w-full sm:w-auto">{submit}</SubmitButton>
      </div>
    </form>
  );
}

/** A labelled box. Wide ones take the whole row. */
export function Field({ id, label, wide, name = id, ...input }: { id: string; label: string; wide?: boolean } & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className">) {
  return <FieldBox id={id} label={label} className={wide ? "sm:col-span-2" : ""}><input id={id} name={name} className={field} {...input} /></FieldBox>;
}

export function Choice({ id, label, wide, name = id, options, defaultValue, placeholder }: {
  id: string; label: string; wide?: boolean; name?: string; defaultValue?: string; placeholder?: string;
  options: readonly { value: string; label: string; disabled?: boolean }[];
}) {
  return (
    <FieldBox id={id} label={label} className={wide ? "sm:col-span-2" : ""}>
      <select id={id} name={name} required={placeholder !== undefined} defaultValue={defaultValue ?? (placeholder !== undefined ? "" : undefined)} className={field}>
        {placeholder !== undefined && <option value="" disabled>{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
      </select>
    </FieldBox>
  );
}

export function Message({ id, label, rows = 3 }: { id: string; label: string; rows?: number }) {
  return <FieldBox id={id} label={label} className="sm:col-span-2"><textarea id={id} name="message" rows={rows} maxLength={1000} className={field} /></FieldBox>;
}

export function Tick({ name, label, ...input }: { name: string; label: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, "name" | "type" | "className">) {
  return <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-1 sm:col-span-2"><input type="checkbox" name={name} className="size-5 shrink-0 accent-obsidian" {...input} />{label}</label>;
}
