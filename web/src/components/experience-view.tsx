import Image from "next/image";
import type { Experience } from "@/content/experiences";
import { fleet } from "@/content/fleet";
import { ReserveLink } from "@/features/booking/reserve-link";
import { ClosingCall } from "./sections";
import { VehicleCard } from "./vehicle-card";

export function ExperienceView({ experience: e }: { experience: Experience }) {
  return (
    <>
      <div className="wrap grid items-end gap-10 pt-24 pb-16 md:pt-32 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pb-24">
        <div className="order-2 lg:order-1 lg:pb-6">
          <h1 className="text-[clamp(2.75rem,6.4vw,6rem)] tracking-tight">{e.title}</h1>
          <p className="mt-6 max-w-lg font-display text-2xl leading-snug font-light lg:text-3xl">{e.intro}</p>
          <p className="mt-4 max-w-lg text-lg text-mist">{e.summary}</p>
          <ReserveLink choose={{ journeyType: e.journeyType }} className="mt-8 w-full sm:w-auto">Reserve a Vehicle</ReserveLink>
        </div>
        <div className="order-1 -mx-5 overflow-hidden md:mx-0 lg:order-2">
          <Image src={e.image} alt={e.alt} preload sizes="(min-width: 1024px) 45vw, 100vw" style={{ objectPosition: e.focus }} className="drift aspect-[4/5] max-h-[46rem] w-full object-cover sm:aspect-[4/3] lg:aspect-[4/5]" />
        </div>
      </div>
      <section className="on-ivory section bg-ivory text-obsidian" aria-label="What to expect">
        <ul className="wrap grid gap-10 md:grid-cols-3">
          {e.points.map((p) => (
            <li key={p.title} className="border-t border-obsidian pt-5">
              <h2 className="text-[1.75rem]">{p.title}</h2>
              <p className="mt-3 text-lg text-ink-soft">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="section" aria-labelledby="cars">
        <div className="wrap">
          <h2 id="cars" className="title">Cars that suit it</h2>
          <ul className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {e.vehicles.map((slug) => fleet.find((v) => v.slug === slug)).filter((v) => v !== undefined).map((v) => <li key={v.slug}><VehicleCard vehicle={v} /></li>)}
          </ul>
        </div>
      </section>
      <ClosingCall />
    </>
  );
}
