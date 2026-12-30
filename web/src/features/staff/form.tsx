"use client";

import { type ReactNode, useActionState, useEffect, useRef } from "react";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "./actions";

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
      if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = typed.current.has(el.name);
      else if ((el instanceof HTMLInputElement && el.type !== "password") || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
        const v = typed.current.get(el.name);
        if (typeof v === "string") el.value = v;
      }
    }
  }, [state]);
  return (
    <form ref={form} action={(data) => { typed.current = data; run(data); }} aria-label={label} className="on-ivory grid items-start gap-x-3 bg-ivory p-3 text-obsidian sm:grid-cols-2 sm:p-5">
      {children}
      <div className="mt-4 px-1 sm:col-span-2">
        <p role="alert" className={state.problem ? "mb-4 font-medium text-error-light" : ""}>{state.problem}</p>
        <SubmitButton waiting={waiting} className="w-full sm:w-auto">{submit}</SubmitButton>
      </div>
    </form>
  );
}
