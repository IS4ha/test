import Image from "next/image";
import type { CSSProperties } from "react";
import { experiences } from "@/content/experiences";
import type { Vehicle } from "@/content/fleet";
import { ReserveLink } from "@/features/booking/reserve-link";
import { TextLink } from "./button";
import { ClosingCall } from "./sections";
import { ExampleTag, Specs } from "./vehicle-card";

export function VehicleView({ vehicle: v }: { vehicle: Vehicle }) {
  return (
    <>
      <div className="relative mx-auto max-w-[1760px] pt-16 lg:pt-20">
        <div className="sheen sheen-once relative overflow-hidden">
          <Image src={v.image} alt={v.alt} preload sizes="100vw" className="settle aspect-[16/9] w-full object-cover object-[50%_72%] lg:aspect-[21/9]" />
          {v.isDemo && <ExampleTag />}
        </div>
      </div>
      <div className="wrap grid gap-12 py-14 md:py-20 lg:grid-cols-[1.3fr_1fr] lg:gap-24">
        <div>
          <h1 className="enter text-[clamp(2.75rem,6vw,5.25rem)] tracking-tight">{v.category}</h1>
          <p style={{ "--i": 1 } as CSSProperties} className="enter mt-6 max-w-xl text-xl text-ivory">{v.summary}</p>
          {v.description.map((d) => <p key={d} className="mt-5 max-w-xl text-lg text-mist">{d}</p>)}
        </div>
        <aside style={{ "--i": 3 } as CSSProperties} className="enter on-ivory self-start bg-ivory p-7 text-obsidian lg:p-9">
          <h2 className="text-2xl">At a glance</h2>
          <Specs vehicle={v} className="mt-5" />
          <p className="mt-5 border-t border-obsidian/15 pt-5 text-ink-soft">{v.goodToKnow}</p>
          <p className="mt-5 font-semibold">Quote on request</p>
          <ReserveLink choose={{ vehicle: v.slug }} style="dark" className="mt-6 w-full">Reserve a Vehicle</ReserveLink>
        </aside>
      </div>
      <section className="wrap pb-20 md:pb-28" aria-labelledby="suits">
        <h2 id="suits" className="text-3xl">Made for</h2>
        <ul className="mt-6 flex flex-wrap gap-x-10 gap-y-2">
          {experiences.filter((e) => e.vehicles.includes(v.slug)).map((e) => <li key={e.slug}><TextLink href={`/experiences/${e.slug}`}>{e.title}</TextLink></li>)}
        </ul>
      </section>
      <ClosingCall />
    </>
  );
}
