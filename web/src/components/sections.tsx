import Image from "next/image";
import Link from "next/link";
import chauffeur from "@/assets/chauffeur.webp";
import interior from "@/assets/interior.webp";
import { site } from "@/config/site";
import { experiences } from "@/content/experiences";
import { fleet } from "@/content/fleet";
import { ButtonLink, TextLink } from "./button";
import { Icon } from "./icons";
import { Reveal } from "./reveal";
import { VehicleCard } from "./vehicle-card";

/** The chauffeur scene and the brand story. */
export function Story({ link = true }: { link?: boolean }) {
  return (
    <section className="relative bg-black" aria-labelledby="story">
      <div className="lg:absolute lg:inset-y-0 lg:right-0 lg:w-[58%]">
        <Image src={chauffeur} alt="A chauffeur in a dark suit holds open the rear door of a black saloon on a wet evening, warm light inside"
          sizes="(min-width: 1024px) 58vw, 100vw" className="aspect-square h-full w-full object-cover object-[60%_20%] sm:aspect-[4/3] lg:aspect-auto" />
        <div className="absolute inset-0 hidden bg-linear-to-r from-black via-black/40 via-25% to-transparent to-55% lg:block" />
      </div>
      <div className="wrap section relative lg:flex lg:min-h-[46rem] lg:items-center">
        <Reveal className="max-w-md">
          <h2 id="story" className="title">Driven for you<span className="text-gold">.</span></h2>
          <p className="mt-6 text-lg text-mist">
            An exceptional car is only half of an arrival. The other half is the person who opens the door, knows the road and leaves you to your thoughts.
          </p>
          <p className="mt-4 text-lg text-mist">
            {site.name} brings the two together. You choose the car. A professional drives it. All you do is arrive.
          </p>
          {link && <div className="mt-8"><TextLink href="/about">About {site.name}</TextLink></div>}
        </Reveal>
      </div>
    </section>
  );
}

export function FleetSection() {
  return (
    <section className="section overflow-hidden" aria-labelledby="fleet-title">
      <Reveal className="wrap flex flex-wrap items-end justify-between gap-6">
        <h2 id="fleet-title" className="title">Our Fleet</h2>
        <TextLink href="/fleet">Compare the vehicles</TextLink>
      </Reveal>
      <Reveal className="mx-auto max-w-[1360px]">
        <ul tabIndex={0} aria-label="Vehicle categories"
          className="rail mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 scroll-px-5 md:px-10 md:scroll-px-10 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible">
          {fleet.map((v) => <li key={v.slug} className="w-[86%] max-w-[26rem] shrink-0 snap-start lg:w-auto lg:max-w-none"><VehicleCard vehicle={v} /></li>)}
        </ul>
      </Reveal>
    </section>
  );
}

export function ExperiencesSection() {
  return (
    <section className="on-ivory section bg-ivory text-obsidian" aria-labelledby="experiences-title">
      <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.25fr] lg:gap-20">
        <Reveal>
          <h2 id="experiences-title" className="title">Experiences</h2>
          <p className="mt-5 max-w-sm text-lg text-ink-soft">Every request begins with the occasion. The car and the timing follow.</p>
          <Image src={interior} alt="Cream leather rear seats of a luxury saloon at night, rain on the window" sizes="(min-width: 1024px) 40vw, 100vw"
            className="mt-10 aspect-[16/9] w-full object-cover lg:aspect-[4/3]" />
        </Reveal>
        <Reveal delay={0.1}><ExperienceList /></Reveal>
      </div>
    </section>
  );
}

export function ExperienceList() {
  return (
    <ul className="border-t border-obsidian/20">
      {experiences.map((e) => (
        <li key={e.slug} className="border-b border-obsidian/20">
          <Link href={`/experiences/${e.slug}`} className="group flex items-center justify-between gap-6 py-6">
            <span>
              <span className="block font-display text-2xl font-light lg:text-[1.75rem]">{e.title}</span>
              <span className="mt-1 block text-ink-soft">{e.summary}</span>
            </span>
            <Icon name="arrow" className="transition-transform duration-200 group-hover:translate-x-1.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const promises = [
  ["Professional drivers", "Every vehicle comes with a chauffeur. You sit back; you never have to drive."],
  ["Premium vehicles", "Three kinds of car, each chosen for a different kind of arrival."],
  ["Personalised service", "A person reads your request, checks the details and writes back."],
  ["Booking convenience", "One short form. No payment until your car and price are confirmed."],
  ["Customer support", `Talk to us before, during and after the journey. ${site.hours}`],
] as const;

export function Promises() {
  return (
    <section className="section" aria-labelledby="promises">
      <div className="wrap">
        <Reveal><h2 id="promises" className="title max-w-2xl">What you can expect</h2></Reveal>
        <Reveal>
          <ul className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-x-8">
            {promises.map(([title, text]) => (
              <li key={title} className="border-t border-graphite pt-5">
                <h3 className="font-sans text-base font-semibold">{title}</h3>
                <p className="mt-2 text-[0.9375rem] text-ash">{text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

export function ClosingCall({ title = "Where shall we take you?" }: { title?: string }) {
  return (
    <section className="section bg-charcoal" aria-labelledby="closing">
      <Reveal className="wrap flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
        <div>
          <h2 id="closing" className="title">{title}</h2>
          <p className="mt-4 text-lg text-mist">Send a request. We confirm the car and the price before you pay.</p>
        </div>
        <ButtonLink href="/reserve" className="w-full sm:w-auto">RESERVE YOUR EXPERIENCE</ButtonLink>
      </Reveal>
    </section>
  );
}

export function PageIntro({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="wrap pt-36 pb-12 md:pt-48 md:pb-16">
      <h1 className="text-[clamp(2.75rem,7vw,6rem)] tracking-tight">{title}</h1>
      {children && <div className="mt-6 max-w-2xl text-lg text-mist md:text-xl">{children}</div>}
    </div>
  );
}
