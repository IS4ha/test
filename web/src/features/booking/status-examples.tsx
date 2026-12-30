"use client";

import Image from "next/image";
import { type KeyboardEvent, useRef, useState } from "react";
import saloon from "@/assets/saloon.webp";
import { Icon } from "@/components/icons";
import { customerViews, milestones } from "./status";
import { Rows } from "./summary";

const sample: [string, string][] = [
  ["Reference", "[Reference]"], ["Pickup", "[Pickup address]"], ["Destination", "[Destination]"], ["When", "[Date and time]"], ["Vehicle", "Luxury Saloons"], ["Total", "[Price]"],
];

/** The five screens a customer can meet after sending a request. Examples only. */
export function StatusExamples() {
  const [index, setIndex] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const { status, view } = customerViews[index]!;
  const stopped = status === "declined" || status === "expired";

  function onKey(e: KeyboardEvent) {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const to = (index + move + customerViews.length) % customerViews.length;
    setIndex(to);
    tabs.current[to]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label="Example screens" onKeyDown={onKey} className="flex flex-wrap gap-2">
        {customerViews.map((c, i) => (
          <button key={c.status} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`tab-${c.status}`} aria-controls="example-screen"
            aria-selected={i === index} tabIndex={i === index ? 0 : -1} onClick={() => setIndex(i)}
            className="min-h-11 border border-graphite px-4 text-[0.9375rem] transition-colors duration-200 hover:border-ash aria-selected:border-gold aria-selected:bg-charcoal">
            {c.view.tab}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="example-screen" aria-labelledby={`tab-${status}`} className="on-ivory mt-6 bg-ivory text-obsidian">
        <p className="bg-gold px-6 py-2 text-sm font-semibold sm:px-10">Example screen. This is not a real booking.</p>
        <div className="grid lg:grid-cols-[1.4fr_1fr]">
          <div className="p-6 sm:p-10">
            <h2 className="text-[clamp(2rem,4vw,3.25rem)]">{view.title}</h2>
            <p className="mt-4 max-w-lg text-lg text-ink-soft">{view.text}</p>
            <ol className="mt-10" aria-label="Progress of this example">
              {milestones.map((m, i) => {
                const done = i < view.done;
                return (
                  <li key={m} className="relative flex items-center gap-4 pb-6 last:pb-0">
                    {i < milestones.length - 1 && <span aria-hidden className={`absolute top-7 bottom-0 left-[0.8125rem] w-0.5 ${i + 1 < view.done ? "bg-obsidian" : "bg-obsidian/20"}`} />}
                    <span aria-hidden className={`relative inline-flex size-7 items-center justify-center border ${done ? "border-obsidian bg-obsidian text-ivory" : "border-obsidian/40"}`}>
                      {done && <Icon name="check" size={16} />}
                    </span>
                    <span className={done ? "font-semibold" : "text-ink-soft"}>{m}{done ? "" : stopped ? ", will not happen" : ", still to come"}</span>
                  </li>
                );
              })}
            </ol>
            {view.action && <p className="mt-10 inline-flex min-h-14 items-center bg-obsidian px-7 font-semibold text-ivory">{view.action}</p>}
            {view.note && <p className="mt-4 max-w-lg text-ink-soft">{view.note}</p>}
          </div>
          <div className="bg-obsidian text-ivory lg:m-3">
            <Image src={saloon} alt="An example luxury saloon" sizes="(min-width: 1024px) 420px, 100vw" className="aspect-[16/9] w-full object-cover" />
            <Rows rows={sample} className="p-6" />
          </div>
        </div>
      </div>
    </div>
  );
}
