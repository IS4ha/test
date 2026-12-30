"use client";

import Image from "next/image";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/button";
import { Icon } from "@/components/icons";
import { fleet, seats, type Vehicle } from "@/content/fleet";
import { useDraft } from "./draft";
import { focusFirstError, JourneyField } from "./fields";
import { checkJourney, type Errors, fields, journeyTypes, whyNot } from "./schema";

const steps = ["Your journey", "Your vehicle", "Check and send"] as const;

export function Reserve() {
  const draft = useDraft();
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [vehicle, setVehicle] = useState<Vehicle["slug"] | "advise" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  function go(to: number) {
    moved.current = true;
    setStep(to);
  }

  function checkStep(e: FormEvent) {
    e.preventDefault();
    const found = checkJourney(draft);
    setErrors(found);
    if (Object.keys(found).length) focusFirstError("reserve", found);
    else go(1);
  }

  const people = Number(draft.passengers);
  const chosen = fleet.find((v) => v.slug === vehicle && !whyNot(v, people));
  const canContinue = Boolean(chosen) || vehicle === "advise";

  return (
    <div className="mx-auto w-full max-w-3xl">
      <ol className="mb-10 flex gap-2" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} className="flex-1">
            <span className={`block h-0.5 ${i <= step ? "bg-gold" : "bg-graphite"}`} />
            <span className={`mt-3 block text-sm ${i === step ? "text-ivory" : "text-ash max-sm:sr-only"}`}>{s}</span>
          </li>
        ))}
      </ol>
      <h1 ref={heading} tabIndex={-1} className="title outline-none">
        {["Reserve a vehicle", "Choose your car", "Check your request"][step]}
      </h1>

      {step === 0 && (
        <form onSubmit={checkStep} noValidate className="mt-8">
          <p className="max-w-xl text-mist">Tell us about the journey. We check it by hand, confirm the price, and only then ask you to pay.</p>
          <div className="on-ivory mt-8 grid bg-ivory p-3 text-obsidian sm:grid-cols-2 sm:p-5">
            {fields.map((f) => <JourneyField key={f} field={f} errors={errors} idPrefix="reserve" />)}
          </div>
          <button type="submit" className={buttonClass("main", "mt-6 w-full")}>Continue</button>
        </form>
      )}

      {step === 1 && (
        <form onSubmit={(e) => { e.preventDefault(); if (canContinue) go(2); }} className="mt-8">
          <fieldset>
            <legend className="text-mist">For {people === 1 ? "1 passenger" : `${people} passengers`}. These are example vehicles, not live availability.</legend>
            <div className="mt-8 grid gap-4">
              {fleet.map((v) => {
                const reason = whyNot(v, people);
                return (
                  <label key={v.slug} className={`grid grid-cols-[112px_1fr] items-center gap-4 border p-3 sm:grid-cols-[220px_1fr] sm:gap-6 ${reason ? "border-graphite" : "cursor-pointer border-graphite hover:border-ash has-checked:border-gold has-checked:bg-charcoal has-focus-visible:outline-2 has-focus-visible:outline-gold"}`}>
                    <input type="radio" name="vehicle" value={v.slug} disabled={Boolean(reason)} checked={vehicle === v.slug && !reason} onChange={() => setVehicle(v.slug)} className="sr-only" />
                    <Image src={v.image} alt="" sizes="(min-width: 640px) 220px, 112px" className={`aspect-[4/3] object-cover sm:aspect-[2/1] ${reason ? "opacity-40" : ""}`} />
                    <span>
                      <span className="block font-display text-xl font-light sm:text-2xl">{v.category}</span>
                      <span className="mt-1 block text-sm text-mist">{reason ?? `${seats(v.passengers)}, ${v.luggage}`}</span>
                      {!reason && <span className="mt-1 block text-sm text-ash">Quote on request</span>}
                    </span>
                  </label>
                );
              })}
              <label className="flex min-h-16 cursor-pointer items-center border border-graphite px-5 py-3 hover:border-ash has-checked:border-gold has-checked:bg-charcoal has-focus-visible:outline-2 has-focus-visible:outline-gold">
                <input type="radio" name="vehicle" value="advise" checked={vehicle === "advise"} onChange={() => setVehicle("advise")} className="sr-only" />
                {people > Math.max(...fleet.map((v) => v.passengers)) ? "Suggest more than one car for my group" : "I am not sure. Suggest something for me"}
              </label>
            </div>
          </fieldset>
          <Buttons onBack={() => go(0)}>
            <button type="submit" disabled={!canContinue} className={buttonClass("main", "grow disabled:bg-graphite disabled:text-ash")}>
              {canContinue ? "Continue" : "Choose an option"}
            </button>
          </Buttons>
        </form>
      )}

      {step === 2 && (
        <div className="mt-8">
          <dl className="divide-y divide-graphite border-y border-graphite">
            {[
              ["Pickup", draft.pickup],
              ["Destination", draft.destination],
              ["When", when(draft.date, draft.time)],
              ["Passengers", draft.passengers],
              ["Journey type", journeyTypes.find((j) => j.value === draft.journeyType)?.label ?? ""],
              ["Vehicle", chosen?.category ?? "Suggest something for me"],
              ["Price", "Quoted by a person, before you pay"],
            ].map(([k, v]) => (
              <div key={k} className="grid gap-1 py-4 sm:grid-cols-[180px_1fr]">
                <dt className="text-ash">{k}</dt><dd className="font-medium [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex gap-4 border border-gold p-5">
            <Icon name="clock" className="mt-0.5 text-gold" />
            <p><strong className="font-semibold">Online requests are not open yet.</strong> This is a preview, so nothing has been sent, no car is held and there is nothing to pay.</p>
          </div>
          <Buttons onBack={() => go(1)}>
            <button type="button" disabled className={buttonClass("main", "grow disabled:bg-graphite disabled:text-ash")}>Send request (opening soon)</button>
          </Buttons>
        </div>
      )}
    </div>
  );
}

function Buttons({ onBack, children }: { onBack: () => void; children: React.ReactNode }) {
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row-reverse">
      {children}
      <button type="button" onClick={onBack} className={buttonClass("outline")}>Back</button>
    </div>
  );
}

function when(date: string, time: string) {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `${day.format(new Date(`${date}T00:00:00Z`))}, ${time}`;
}
