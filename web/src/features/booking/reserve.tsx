"use client";

import Image from "next/image";
import { type FormEvent, type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { buttonClass, ButtonLink } from "@/components/button";
import { Icon } from "@/components/icons";
import { fleet, seats } from "@/content/fleet";
import { setDraft, useDraft } from "./draft";
import type { SendResult } from "./actions";
import { DraftField, FieldBox, focusFirstError, StopField } from "./fields";
import { checkDetails, checkJourney, type Draft, type Errors, extrasFor, MAX_STOPS, whyNot } from "./schema";
import { describe, Rows } from "./summary";

const steps = [
  { name: "Journey", title: "Where shall we take you?" },
  { name: "Vehicle", title: "Choose your car" },
  { name: "Extras", title: "Anything to arrange?" },
  { name: "Details", title: "How do we reach you?" },
  { name: "Review", title: "Check your request" },
] as const;

const hasVehicle = (d: Draft) => {
  const car = fleet.find((v) => v.slug === d.vehicle);
  return d.vehicle === "advise" || Boolean(car && !whyNot(car, Number(d.passengers), Number(d.luggage)));
};

/** The furthest step the answers allow, whatever the browser's history says. */
function furthest(d: Draft): number {
  if (Object.keys(checkJourney(d)).length) return 0;
  if (!hasVehicle(d)) return 1;
  return Object.keys(checkDetails(d)).length ? 3 : 4;
}

/** Without `send`, the form is a preview: the last step leads to examples and nothing leaves the browser. */
export function Reserve({ send, test = false }: { send?: (draft: Draft, key: string) => Promise<SendResult>; test?: boolean }) {
  const draft = useDraft();
  const [{ wanted, move }, setPlace] = useState({ wanted: 0, move: "" });
  const setWanted = (to: number) => setPlace((p) => ({ wanted: to, move: to < p.wanted ? "step-back" : "step-next" }));
  const [tried, setTried] = useState(false);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const step = Math.min(wanted, furthest(draft));
  const [sending, startSending] = useTransition();
  const [problem, setProblem] = useState("");
  // One key for each form, so pressing twice or trying again cannot make two bookings.
  const key = useRef("");

  // The browser's own Back button moves one step back, not off the page.
  useEffect(() => {
    window.history.replaceState({ ...window.history.state, step: 0 }, "");
    const onBack = (e: PopStateEvent) => {
      moved.current = true;
      setTried(false);
      setWanted(Number(e.state?.step) || 0);
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  function go(to: number) {
    moved.current = true;
    setTried(false);
    setWanted(to);
    window.history.pushState({ step: to }, "");
  }

  const all: Errors = step === 0 ? checkJourney(draft) : step === 3 ? checkDetails(draft) : {};
  const errors = tried ? all : Object.fromEntries(Object.entries(all).filter(([f]) => left.has(f)));
  const onLeave = (field: string) => setLeft((s) => new Set(s).add(field));

  function next(e: FormEvent) {
    e.preventDefault();
    if (step === 4) return submit();
    setTried(true);
    if (Object.keys(all).length) focusFirstError("reserve", all);
    else if (step !== 1 || hasVehicle(draft)) go(step + 1);
  }

  function submit() {
    if (!send || sending) return;
    setProblem("");
    key.current ||= crypto.randomUUID();
    startSending(async () => {
      try {
        const result = await send(draft, key.current);
        // Only a refusal comes back. Success moves to the booking's own page.
        if (result?.message) setProblem([result.message, ...Object.values(result.errors ?? {})].join(" "));
      } catch (e) {
        if (isRedirect(e)) throw e;
        setProblem("We could not reach our server, so we do not know if your request arrived. Check your connection and press Send again. It will not be sent twice.");
      }
    });
  }

  const shared = { errors, idPrefix: "reserve", onLeave };

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[1fr_21rem] xl:grid-cols-[1fr_24rem] xl:gap-20">
      <div className="min-w-0">
        <ol className="flex gap-2" aria-label="Progress">
          {steps.map((s, i) => (
            <li key={s.name} aria-current={i === step ? "step" : undefined} className="flex-1">
              <span className="block h-0.5 bg-graphite"><span className={`block h-full origin-left bg-gold transition-transform duration-500 ease-arrive ${i <= step ? "" : "scale-x-0"}`} /></span>
              <span className={`mt-3 block text-sm max-sm:sr-only ${i === step ? "text-ivory" : "text-ash"}`}>{s.name}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-ash sm:hidden" aria-hidden>Step {step + 1} of {steps.length}</p>
        <h1 ref={heading} tabIndex={-1} className="title mt-6 outline-none sm:mt-10"><span key={step} className={`block ${move}`}>{steps[step]!.title}</span></h1>

        <form onSubmit={next} noValidate className="mt-8" aria-label={steps[step]!.name}>
          <div key={step} className={move}>
          {step === 0 && <JourneyStep {...shared} />}
          {step === 1 && <VehicleStep missing={tried && !hasVehicle(draft)} />}
          {step === 2 && <ExtrasStep />}
          {step === 3 && <DetailsStep {...shared} />}
          {step === 4 && <ReviewStep onEdit={go} open={Boolean(send)} test={test} />}
          </div>

          {step === 4 && <p role="alert" className={problem ? "mt-6 font-medium text-error-dark" : ""}>{problem}</p>}
          <div className="sticky bottom-0 z-20 -mx-5 mt-8 flex gap-3 border-t border-graphite bg-obsidian/95 px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
            {step > 0 && <button type="button" onClick={() => go(step - 1)} className={buttonClass("outline", "!px-5 sm:!px-7")}>Back</button>}
            {step < 4
              ? <button type="submit" className={buttonClass("main", "grow")}>Continue</button>
              : send
                ? <button type="submit" disabled={sending} className={buttonClass("main", "grow disabled:opacity-60")}>{sending ? "Sending" : "Send request"}</button>
              : <ButtonLink href="/reserve/example" className="grow">See what happens next</ButtonLink>}
          </div>
        </form>
      </div>
      <Aside draft={draft} step={step} />
    </div>
  );
}

/** Next.js moves to another page by throwing. That must not be mistaken for a failure. */
const isRedirect = (e: unknown) => typeof e === "object" && e !== null && "digest" in e && String(e.digest).startsWith("NEXT_REDIRECT");

type StepProps = { errors: Errors; idPrefix: string; onLeave: (field: string) => void };
const panel = "on-ivory grid items-start bg-ivory p-3 text-obsidian sm:grid-cols-2 sm:p-5";

function JourneyStep(props: StepProps) {
  const { journeyType, stops, returnTrip } = useDraft();
  const hourly = journeyType === "hourly";
  return (
    <div className={panel}>
      <DraftField field="journeyType" className="sm:col-span-2" {...props} />
      <DraftField field="pickup" className="sm:col-span-2" {...props} />
      {stops.map((_, i) => <StopField key={i} index={i} {...props} />)}
      <DraftField field="destination" label={hourly ? "Finish (if you know it)" : undefined} className="sm:col-span-2" {...props} />
      {stops.length < MAX_STOPS && (
        <button type="button" onClick={() => setDraft({ stops: [...stops, ""] })} className="flex min-h-13 items-center gap-3 px-4 text-left font-semibold sm:col-span-2">
          <Icon name="plus" size={20} />Add a stop
        </button>
      )}
      <DraftField field="date" {...props} />
      <DraftField field="time" {...props} />
      {hourly && <DraftField field="hours" className="added sm:col-span-2" {...props} />}
      {journeyType === "airport" && <DraftField field="flight" className="added sm:col-span-2" {...props} />}
      <DraftField field="passengers" {...props} />
      <DraftField field="luggage" {...props} />
      {!hourly && (
        <Tick label="I need a return journey" checked={returnTrip === "yes"} onChange={(on) => setDraft({ returnTrip: on ? "yes" : "no" })} className="sm:col-span-2" />
      )}
      {!hourly && returnTrip === "yes" && <><DraftField field="returnDate" className="added" {...props} /><DraftField field="returnTime" className="added" {...props} /></>}
    </div>
  );
}

function Tick({ label, checked, onChange, className = "" }: { label: string; checked: boolean; onChange: (on: boolean) => void; className?: string }) {
  return (
    <label className={`flex min-h-14 cursor-pointer items-center gap-4 px-4 py-2 font-medium has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-obsidian ${className}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="inline-flex size-6 shrink-0 items-center justify-center border border-obsidian text-transparent transition-colors duration-200 peer-checked:bg-obsidian peer-checked:text-ivory"><Icon name="check" size={16} /></span>
      {label}
    </label>
  );
}

function VehicleStep({ missing }: { missing: boolean }) {
  const draft = useDraft();
  const people = Number(draft.passengers);
  const cases = Number(draft.luggage);
  const noneFit = fleet.every((v) => whyNot(v, people, cases));
  const card = "relative cursor-pointer border border-graphite transition-colors duration-200 hover:border-ash has-checked:border-gold has-checked:bg-charcoal has-focus-visible:outline-2 has-focus-visible:outline-gold";
  return (
    <fieldset>
      <legend className="text-mist">
        For {people === 1 ? "1 passenger" : `${people} passengers`} with {cases === 0 ? "no large cases" : cases === 1 ? "1 large case" : `${cases} large cases`}. These are example vehicles, not live availability.
      </legend>
      {missing && <p role="alert" className="mt-4 font-medium text-error-dark">Choose a car, or ask us to suggest one.</p>}
      <div className="mt-6 grid gap-4">
        {fleet.map((v) => {
          const reason = whyNot(v, people, cases);
          return (
            <label key={v.slug} className={`grid items-center sm:grid-cols-[1.1fr_1fr] ${reason ? "relative border border-graphite" : card}`}>
              <input type="radio" name="vehicle" value={v.slug} disabled={Boolean(reason)} checked={draft.vehicle === v.slug && !reason} onChange={() => setDraft({ vehicle: v.slug })} className="peer sr-only" />
              <Image src={v.image} alt="" sizes="(min-width: 640px) 420px, 100vw" className={`aspect-[11/5] w-full object-cover object-[50%_70%] sm:aspect-[16/9] ${reason ? "opacity-35 grayscale" : ""}`} />
              <span aria-hidden className="absolute top-3 right-3 inline-flex size-8 items-center justify-center bg-gold text-obsidian scale-50 opacity-0 transition-[opacity,scale] duration-300 ease-arrive peer-checked:scale-100 peer-checked:opacity-100"><Icon name="check" size={18} /></span>
              <span className="p-5 sm:p-7">
                <span className="block font-display text-2xl font-light">{v.category}</span>
                <span className={`mt-2 block ${reason ? "text-ivory" : "text-mist"}`}>{reason ?? `${seats(v.passengers)}, ${v.luggage}`}</span>
                {!reason && <span className="mt-1 block text-sm text-ash">Price confirmed before you pay</span>}
              </span>
            </label>
          );
        })}
        <label className={`${card} flex min-h-16 items-center px-5 py-4 sm:px-7`}>
          <input type="radio" name="vehicle" value="advise" checked={draft.vehicle === "advise"} onChange={() => setDraft({ vehicle: "advise" })} className="peer sr-only" />
          <span>{noneFit ? "Suggest more than one car for my group" : "I am not sure. Suggest something for me"}</span>
          <span aria-hidden className="ml-auto inline-flex size-8 shrink-0 items-center justify-center bg-gold text-obsidian scale-50 opacity-0 transition-[opacity,scale] duration-300 ease-arrive peer-checked:scale-100 peer-checked:opacity-100"><Icon name="check" size={18} /></span>
        </label>
      </div>
    </fieldset>
  );
}

function ExtrasStep() {
  const draft = useDraft();
  return (
    <>
      <p className="max-w-xl text-mist">Tick what matters and we will tell you what is possible. You can also leave this page empty.</p>
      <div className="on-ivory mt-6 bg-ivory p-3 text-obsidian sm:p-5">
        {extrasFor(draft.journeyType).map((x) => (
          <Tick key={x.value} label={x.label} checked={draft.extras.includes(x.value)} className="border-b border-obsidian/20"
            onChange={(on) => setDraft({ extras: on ? [...draft.extras, x.value] : draft.extras.filter((e) => e !== x.value) })} />
        ))}
        <FieldBox id="reserve-notes" label="Anything else (optional)">
          <textarea id="reserve-notes" value={draft.notes} maxLength={1000} rows={4} onChange={(e) => setDraft({ notes: e.target.value })}
            placeholder="A route you love, a stop for photographs, the ages of any children"
            className="w-full resize-y bg-transparent py-2 text-base outline-none placeholder:text-ink-soft" />
        </FieldBox>
      </div>
    </>
  );
}

function DetailsStep(props: StepProps) {
  return (
    <>
      <p className="max-w-xl text-mist">We use these only to answer your request. You do not need an account.</p>
      <div className={`${panel} mt-6`}>
        <DraftField field="name" className="sm:col-span-2" {...props} />
        <DraftField field="email" {...props} />
        <DraftField field="phone" {...props} />
      </div>
    </>
  );
}

function ReviewStep({ onEdit, open, test }: { onEdit: (step: number) => void; open: boolean; test: boolean }) {
  const d = describe(useDraft());
  const groups: [string, number, [string, string][]][] = [["Journey", 0, d.journey], ["Vehicle", 1, d.vehicle], ["Extras", 2, d.arrange], ["Your details", 3, d.contact]];
  return (
    <>
      {groups.map(([title, step, rows]) => (
        <section key={title} aria-label={title} className="border-t border-graphite py-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl">{title}</h2>
            <button type="button" onClick={() => onEdit(step)} className="min-h-11 underline decoration-gold underline-offset-4">Change<span className="sr-only"> {title.toLowerCase()}</span></button>
          </div>
          {rows.length ? <Rows rows={rows} className="mt-1" /> : <p className="mt-1 text-ash">Nothing added</p>}
        </section>
      ))}
      <div className="flex gap-4 border border-gold p-5">
        <Icon name="clock" className="mt-0.5 text-gold" />
        {open ? <p>{test && <strong className="font-semibold">This is a test website, so no car will come. </strong>}Sending this is free and books nothing. We check the car and the price, then write to you. We use your details only to answer this request.</p>
          : <p><strong className="font-semibold">Online requests are not open yet.</strong> This is a preview, so nothing has been sent, no car is held and there is nothing to pay. The next page shows examples of what you would see.</p>}
      </div>
    </>
  );
}

function Aside({ draft, step }: { draft: Draft; step: number }) {
  const d = describe(draft);
  const rows = [...d.journey, ...d.vehicle, ...d.arrange.filter(([k]) => k !== "Notes")];
  const car = fleet.find((v) => v.slug === draft.vehicle);
  return (
    <aside aria-label="How it works" className="border-t border-graphite pt-8 lg:sticky lg:top-28 lg:border-0 lg:pt-0">
      {step < 4 && (
        <div className="hidden bg-black lg:mb-8 lg:block">
          {car && <Image key={car.slug} src={car.image} alt="" sizes="384px" className="page-in aspect-[11/5] w-full object-cover object-[50%_70%]" />}
          <div className="p-6"><h2 className="text-2xl">Your request so far</h2><Rows rows={rows} className="mt-3 text-[0.9375rem]" /></div>
        </div>
      )}
      <HowItWorks />
    </aside>
  );
}

export function HowItWorks({ children }: { children?: ReactNode }) {
  const list = [
    ["You ask", "Sending a request is free and commits you to nothing."],
    ["We check", "A person confirms the car, the driver and the price."],
    ["You pay", "We send a secure payment link. The booking is made when it is paid."],
  ];
  return (
    <div>
      <h2 className="font-sans text-base font-semibold">Request first, then pay</h2>
      <ol className="mt-4 space-y-4">
        {list.map(([t, text]) => (
          <li key={t} className="border-l border-gold pl-4"><p className="font-semibold">{t}</p><p className="text-[0.9375rem] text-ash">{text}</p></li>
        ))}
      </ol>
      {children}
    </div>
  );
}
