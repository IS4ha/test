"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/button";
import { FieldBox } from "@/features/booking/fields";
import { checkCode, startTwoStep } from "./actions";
import { StaffForm } from "./form";
import { field } from "./styles";

export function TwoStep({ factor, next }: { factor: string | null; next: string }) {
  const [setup, setSetup] = useState<{ picture: string; secret: string; factor: string } | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const id = factor ?? setup?.factor;

  if (!id) {
    return (
      <>
        <button type="button" disabled={busy} className={buttonClass("main", "disabled:opacity-60")}
          onClick={() => start(async () => { const r = await startTwoStep(); if ("problem" in r) setProblem(r.problem); else setSetup(r); })}>
          {busy ? "Preparing" : "Set up two-step sign-in"}
        </button>
        <p role="alert" className="mt-4 text-error-dark">{problem}</p>
      </>
    );
  }
  return (
    <>
      {setup && (
        <div className="mb-8 max-w-xl">
          <p>Scan this with an authenticator app, such as Google Authenticator or Microsoft Authenticator, then type the code it shows.</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- a picture made for this person only */}
          <img src={setup.picture} alt="Square code to scan with your authenticator app" width={220} height={220} className="mt-6 bg-white p-3" />
          <p className="mt-4 text-ash">Cannot scan it? Type this into the app: <span data-testid="secret" className="font-mono break-all text-ivory">{setup.secret}</span></p>
        </div>
      )}
      <StaffForm action={checkCode} label="Two-step code" submit="Continue" waiting="Checking">
        <input type="hidden" name="factor" value={id} />
        <input type="hidden" name="next" value={next} />
        <FieldBox id="code" label="6-number code" className="sm:col-span-2">
          <input id="code" name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={7} className={field} />
        </FieldBox>
      </StaffForm>
    </>
  );
}
