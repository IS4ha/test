"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { buttonClass } from "@/components/button";
import { useDraft } from "./draft";
import { focusFirstError, JourneyField } from "./fields";
import { checkJourney, type Errors } from "./schema";

/** The light booking bar under the opening scene. Phones use the Reserve page instead. */
export function BookingBar() {
  const router = useRouter();
  const draft = useDraft();
  const [errors, setErrors] = useState<Errors>({});

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = checkJourney(draft);
    setErrors(found);
    if (Object.keys(found).length) focusFirstError("bar", found);
    else router.push("/reserve");
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Plan your journey" className="on-ivory bg-ivory p-3 text-obsidian lg:p-4">
      <div className="grid grid-cols-2 items-start lg:grid-cols-3 xl:grid-cols-[1.35fr_1.35fr_1.05fr_0.85fr_0.8fr_1.25fr_auto]">
        <JourneyField field="pickup" errors={errors} idPrefix="bar" />
        <JourneyField field="destination" errors={errors} idPrefix="bar" />
        <JourneyField field="date" errors={errors} idPrefix="bar" />
        <JourneyField field="time" errors={errors} idPrefix="bar" />
        <JourneyField field="passengers" errors={errors} idPrefix="bar" />
        <JourneyField field="journeyType" errors={errors} idPrefix="bar" />
        <button type="submit" className={buttonClass("dark", "col-span-full mt-3 xl:col-span-1 xl:mt-0 xl:ml-3 xl:min-h-[4.5rem]")}>Continue</button>
      </div>
    </form>
  );
}
