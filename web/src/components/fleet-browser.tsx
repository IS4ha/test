"use client";

import Image from "next/image";
import { type KeyboardEvent, useRef, useState } from "react";
import { fleet } from "@/content/fleet";
import { ReserveLink } from "@/features/booking/reserve-link";
import { TextLink } from "./button";
import { ExampleTag, Specs } from "./vehicle-card";

/** One category at a time, on a large picture. */
export function FleetBrowser() {
  const [index, setIndex] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(e: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (index + step + fleet.length) % fleet.length;
    setIndex(next);
    tabs.current[next]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label="Vehicle categories" onKeyDown={onKey} className="wrap flex justify-between gap-2 border-b border-graphite sm:justify-start sm:gap-12">
        {fleet.map((v, i) => (
          <button key={v.slug} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`tab-${v.slug}`} aria-controls={`panel-${v.slug}`}
            aria-selected={i === index} tabIndex={i === index ? 0 : -1} onClick={() => setIndex(i)}
            className="-mb-px min-h-14 border-b-2 border-transparent text-[0.9375rem] text-mist transition-colors duration-200 hover:text-ivory aria-selected:border-gold aria-selected:text-ivory sm:text-xl">
            {v.category}
          </button>
        ))}
      </div>
      {fleet.map((v, i) => (
        <div key={v.slug} role="tabpanel" id={`panel-${v.slug}`} aria-labelledby={`tab-${v.slug}`} hidden={i !== index}>
          <div className="relative mx-auto max-w-[1760px]">
            <Image src={v.image} alt={v.alt} sizes="100vw" loading={i === 0 ? "eager" : "lazy"} className="aspect-[11/5] w-full object-cover object-[50%_72%] md:aspect-[21/9]" />
            {v.isDemo && <ExampleTag />}
          </div>
          <div className="wrap grid gap-8 py-12 md:py-16 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
            <div>
              <h2 className="title">{v.category}</h2>
              <p className="mt-4 max-w-xl text-lg text-mist">{v.summary}</p>
            </div>
            <div>
              <Specs vehicle={v} className="mb-3" />
              <p className="text-ash">Quote on request</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
                <ReserveLink choose={{ vehicle: v.slug }}>Reserve a Vehicle</ReserveLink>
                <TextLink href={`/fleet/${v.slug}`}>View {v.plural}</TextLink>
                
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
