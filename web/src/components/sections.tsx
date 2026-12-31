import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import chauffeur from "@/assets/chauffeur.webp";
import coast from "@/assets/coast.webp";
import headlight from "@/assets/headlight.webp";
import interior from "@/assets/interior.webp";
import journey from "@/assets/journey.webp";
import leather from "@/assets/leather.webp";
import umbrella from "@/assets/umbrella.webp";
import wheel from "@/assets/wheel.webp";
import { site } from "@/config/site";
import { experiences } from "@/content/experiences";
import { fleet } from "@/content/fleet";
import { ButtonLink, TextLink } from "./button";
import { Film, FilmButton } from "./film";
import { Icon } from "./icons";
import { Reveal } from "./reveal";
import { VehicleCard } from "./vehicle-card";

/** The chauffeur scene and the brand story. */
export function Story({ link = true }: { link?: boolean }) {
  return (
    <section className="relative bg-black" aria-labelledby="story">
      <div className="overflow-hidden lg:absolute lg:inset-y-0 lg:right-0 lg:w-[58%]">
        <Reveal settle className="h-full"><Film name="welcome" still={chauffeur} alt="A chauffeur in a dark suit holds open the rear door of a black saloon on a wet evening, warm light inside"
          sizes="(min-width: 1024px) 58vw, 100vw" className="aspect-square sm:aspect-[4/3] lg:aspect-auto lg:h-full" fit="object-[60%_20%]" button={null} /></Reveal>
        <div className="pointer-events-none absolute inset-0 hidden bg-linear-to-r from-black via-black/40 via-25% to-transparent to-55% lg:block" />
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
      <FilmButton className="absolute top-[calc(100vw-3.75rem)] right-4 sm:top-[calc(75vw-3.75rem)] lg:top-auto lg:right-10 lg:bottom-10" />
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
      <div className="mx-auto max-w-[1360px]">
        <ul tabIndex={0} aria-label="Vehicle categories"
          className="rail mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 scroll-px-5 md:px-10 md:scroll-px-10 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible">
          {fleet.map((v, i) => <Reveal as="li" order={i} key={v.slug} className="w-[86%] max-w-[26rem] shrink-0 snap-start lg:w-auto lg:max-w-none"><VehicleCard vehicle={v} /></Reveal>)}
        </ul>
      </div>
    </section>
  );
}

export function ExperiencesSection() {
  return (
    <section className="on-ivory section overflow-hidden bg-ivory text-obsidian" aria-labelledby="experiences-title">
      <Reveal className="wrap flex flex-wrap items-end justify-between gap-6">
        <h2 id="experiences-title" className="title">Experiences</h2>
        <p className="max-w-sm text-lg text-ink-soft">Every request begins with the occasion. The car and the timing follow.</p>
      </Reveal>
      <Reveal className="mt-10 lg:mt-14"><ExperienceGallery /></Reveal>
    </section>
  );
}

/** Tall pictures that open sideways on wide screens and swipe on phones. */
export function ExperienceGallery() {
  return (
    <ul aria-label="Experiences" className="panels rail mx-auto flex max-w-[1360px] snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 md:scroll-px-10 md:px-10 lg:h-[40rem] lg:gap-2 lg:overflow-visible">
      {experiences.map((e) => (
        <li key={e.slug} className="relative aspect-[3/4.4] w-[78%] max-w-[22rem] shrink-0 snap-start overflow-hidden bg-black text-ivory lg:aspect-auto lg:w-auto lg:max-w-none">
          <Image src={e.image} alt={e.alt} sizes="(min-width: 1024px) 640px, 80vw" style={{ objectPosition: e.focus }}
            className="absolute inset-y-0 left-1/2 h-full w-full max-w-none -translate-x-1/2 object-cover lg:w-[40rem]" />
          <span className="absolute inset-0 bg-linear-to-t from-obsidian/95 via-obsidian/30 via-45% to-transparent" />
          <Link href={`/experiences/${e.slug}`} className="absolute inset-0 flex items-end p-6 focus-visible:-outline-offset-4 focus-visible:!outline-gold lg:p-0">
            <span aria-hidden className="closed absolute bottom-6 left-1/2 hidden -translate-x-1/2 rotate-180 font-display text-xl font-light whitespace-nowrap [writing-mode:vertical-rl] lg:block">{e.title}</span>
            <span className="open lg:w-[27rem] lg:shrink-0 lg:p-8">
              <span className="block font-display text-[1.75rem] leading-tight font-light lg:text-[2.25rem]">{e.title}</span>
              <span className="mt-2 flex items-end justify-between gap-6 text-mist"><span>{e.summary}</span><Icon name="arrow" className="mb-0.5 text-ivory" /></span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Where it starts: one wide picture, few words. */
export function WalesSection() {
  return (
    <section className="relative isolate overflow-hidden bg-obsidian" aria-labelledby="wales-title">
      <Film name="coast" still={coast} alt="A car with its lights on follows a winding coast road above a dark sea" sizes="(min-width: 768px) 100vw, 180vw"
        className="!absolute inset-0 -z-10" fit="object-[31%_50%] md:object-[50%_55%]" button={null} />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-obsidian/90 via-obsidian/45 via-40% to-transparent md:bg-linear-to-l md:from-obsidian/80 md:via-obsidian/30 md:to-transparent" />
      <div className="wrap flex min-h-[46rem] items-start pt-20 pb-24 md:min-h-[min(100svh,56rem)] md:items-center md:justify-end">
        <Reveal className="max-w-md">
          <h2 id="wales-title" className="title">It begins in Wales<span className="text-gold">.</span></h2>
          <p className="mt-6 text-lg text-ivory">Slate, sea and mountain roads. Some journeys are worth taking slowly, from a quiet seat with nothing to do but look.</p>
          <div className="mt-6"><TextLink href="/experiences/long-journeys">Long journeys</TextLink></div>
        </Reveal>
      </div>
      <FilmButton className="absolute right-5 bottom-5 md:right-10 md:bottom-10" />
    </section>
  );
}

/** A film that opens to the full screen as you scroll, one line at a time. Without scroll timelines it is simply full width. */
export function JourneyFilm() {
  return (
    <section className="journey relative bg-obsidian" aria-labelledby="journey-title">
      <div className="journey-stage relative flex h-svh min-h-[34rem] items-end overflow-hidden">
        <div className="journey-frame absolute inset-0 overflow-hidden">
          <Film name="journey" still={journey} alt="The view over a black bonnet through a tunnel of warm lights" sizes="(min-width: 768px) 100vw, 180vw" className="h-full" button="right-5 top-32 md:right-10 lg:top-auto lg:bottom-10" />
          <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-obsidian/90 via-obsidian/25 to-obsidian/10" />
        </div>
        <h2 id="journey-title" className="wrap pointer-events-none relative pb-24 text-[clamp(2.5rem,7vw,6.5rem)] leading-[1.04] tracking-tight lg:pb-20">
          <span className="journey-line block">The door closes.</span>{" "}
          <span className="journey-line block">The noise stops.</span>{" "}
          <span className="journey-line block">The journey begins<span className="text-gold">.</span></span>
        </h2>
      </div>
    </section>
  );
}

const tile = "relative overflow-hidden";
const caption = "mt-3 text-mist";

/** Four close-ups at different speeds. */
export function DetailsSection() {
  return (
    <section className="section overflow-hidden" aria-labelledby="details-title">
      <div className="wrap grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-6 md:gap-y-12 lg:grid-cols-12 lg:gap-x-8">
        <Reveal className="col-span-2 mb-2 lg:col-span-5 lg:self-end lg:pb-10">
          <h2 id="details-title" className="title">It is all in the details<span className="text-gold">.</span></h2>
          <p className="mt-6 max-w-md text-lg text-mist">You notice the first one from across the road, and the last one long after you are home.</p>
        </Reveal>
        <Reveal as="figure" className="col-span-2 lg:col-span-7">
          <div className={`${tile} aspect-[3/2]`}><Image src={leather} alt="Cream leather stitched in long panels beside dark wood and a thin line of warm light" sizes="(min-width: 1024px) 55vw, 100vw" className="drift h-full w-full object-cover" /></div>
          <figcaption className={caption}>A seat you sink into</figcaption>
        </Reveal>
        <Reveal as="figure" className="float-slow lg:col-span-5">
          <div className={`${tile} aspect-[2/3]`}><Image src={headlight} alt="Rain on black paint around a narrow, bright headlight" sizes="(min-width: 1024px) 38vw, 48vw" className="drift h-full w-full object-cover" /></div>
          <figcaption className={caption}>Light before it arrives</figcaption>
        </Reveal>
        <Reveal as="figure" order={1} className="float-fast mt-10 lg:col-span-4 lg:mt-32">
          <Film name="umbrella" still={umbrella} alt="An open umbrella beside the open door of a black car on a rainy night" sizes="(min-width: 1024px) 30vw, 48vw" className="aspect-[2/3]" button="right-2 bottom-2" />
          <figcaption className={caption}>Rain or shine</figcaption>
        </Reveal>
        <Reveal as="figure" order={2} className="float-slow col-span-2 lg:col-span-3 lg:mt-64">
          <Film name="wheel" still={wheel} alt="A dark alloy wheel turning as light passes across it" sizes="(min-width: 1024px) 60vw, 100vw" className="aspect-video lg:aspect-[3/4]" fit="object-[42%_50%]" />
          <figcaption className={caption}>Power, kept quiet</figcaption>
        </Reveal>
      </div>
    </section>
  );
}

/** One wide picture between two parts of a page. */
export function PictureBand({ still, alt }: { still: StaticImageData; alt: string }) {
  return <div className="overflow-hidden"><Image src={still} alt={alt} sizes="(min-width: 768px) 100vw, 160vw" className="drift h-[26rem] w-full object-cover md:h-[min(80svh,44rem)]" /></div>;
}

export function ExperienceList() {
  return (
    <ul className="border-t border-obsidian/20">
      {experiences.map((e) => (
        <Reveal as="li" key={e.slug} className="border-b border-obsidian/20">
          <Link href={`/experiences/${e.slug}`} className="group flex items-center gap-5 py-5 sm:gap-8">
            <Image src={e.image} alt="" sizes="160px" style={{ objectPosition: e.focus }} className="aspect-[3/4] w-20 shrink-0 object-cover transition-opacity duration-300 group-hover:opacity-85 sm:aspect-[4/3] sm:w-40" />
            <span className="grow">
              <span className="block font-display text-2xl font-light lg:text-[1.75rem]">{e.title}</span>
              <span className="mt-1 block text-ink-soft">{e.summary}</span>
            </span>
            <Icon name="arrow" className="transition-transform duration-200 group-hover:translate-x-1.5" />
          </Link>
        </Reveal>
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
    <section className="section" aria-labelledby="promises-title">
      <div className="wrap grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
        <Reveal className="lg:sticky lg:top-32 lg:self-start">
          <h2 id="promises-title" className="title">What you can expect</h2>
        </Reveal>
        <ul className="border-b border-graphite">
          {promises.map(([title, text]) => (
            <li key={title} className="border-t border-graphite">
              <Reveal className="grid gap-2 py-7 sm:grid-cols-[1fr_1.2fr] sm:gap-8">
                <h3 className="text-2xl lg:text-[1.75rem]">{title}</h3>
                <p className="text-mist">{text}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function ClosingCall({ title = "Where shall we take you?" }: { title?: string }) {
  return (
    <section className="relative isolate overflow-hidden bg-obsidian" aria-labelledby="closing-title">
      <Film name="cabin" still={interior} alt="" sizes="(min-width: 768px) 100vw, 180vw" className="!absolute inset-0 -z-10" fit="object-[70%_50%]" button={null} />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-t from-obsidian via-obsidian/60 to-obsidian/20 md:bg-linear-to-r md:from-obsidian/95 md:via-obsidian/55 md:to-transparent" />
      <Reveal className="wrap flex min-h-[36rem] flex-col items-start justify-end py-16 md:min-h-[40rem] md:justify-center md:py-24">
        <h2 id="closing-title" className="title max-w-xl">{title}</h2>
        <p className="mt-4 max-w-md text-lg text-ivory">Send a request. We confirm the car and the price before you pay.</p>
        <ButtonLink href="/reserve" className="mt-8 w-full sm:w-auto">RESERVE YOUR EXPERIENCE</ButtonLink>
      </Reveal>
      <FilmButton className="absolute top-5 right-5 md:top-auto md:right-10 md:bottom-10" />
    </section>
  );
}

export function PageIntro({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="wrap pt-36 pb-12 md:pt-48 md:pb-16">
      <h1 className="enter text-[clamp(2.75rem,7vw,6rem)] tracking-tight">{title}</h1>
      {children && <div style={{ "--i": 2 } as React.CSSProperties} className="enter mt-6 max-w-2xl text-lg text-mist md:text-xl">{children}</div>}
    </div>
  );
}
