import Image from "next/image";
import type { CSSProperties } from "react";
import car from "@/assets/hero-car.webp";
import mist from "@/assets/mist.webp";
import { site } from "@/config/site";
import { BookingBar } from "@/features/booking/booking-bar";
import { ButtonLink } from "./button";
import { FilmButton } from "./film";

const order = (i: number) => ({ "--i": i }) as CSSProperties;

/** Slow mist around the car. The picture joins up with itself, so it can drift without a seam. */
function Mist({ className, back = false }: { className: string; back?: boolean }) {
  return (
    <div aria-hidden className={`mist pointer-events-none absolute -inset-x-[6%] h-[75%] overflow-hidden ${className}`}>
      <Image src={mist} alt="" loading="eager" sizes="100vw" className={`h-full w-[200%] max-w-none object-fill ${back ? "mist-back" : "mist-on"}`} />
    </div>
  );
}

export function Hero() {
  return (
    <section className="hero relative overflow-hidden pt-[calc(6.5rem+env(safe-area-inset-top))] md:pt-28 lg:pt-32" aria-labelledby="hero-title">
      <div className="wrap md:text-center">
        <p className="enter mb-4 text-[0.9375rem] tracking-[0.12em] text-mist md:mb-5 md:text-base">{site.tagline}</p>
        <h1 id="hero-title" className="hero-out md:-mx-10">
          <span className="word"><span>ARRIVE</span></span> <br className="md:hidden" /><span className="word" style={order(1)}><span>DIFFERENT<span className="full-stop text-gold">.</span></span></span>
        </h1>
      </div>
      <div className="stage hero-near">
        <Mist className="-top-[8%] opacity-80" />
        <Image src={car} alt="A black supercar in a dark studio, headlights on" preload sizes="(min-width: 768px) 88vw, 142vw" className="hero-car h-auto w-full" />
        <Image src={car} alt="" aria-hidden sizes="(min-width: 768px) 88vw, 142vw" className="sweep pointer-events-none absolute inset-0 h-auto w-full" />
        <Mist className="top-[42%] opacity-60" back />
      </div>
      <FilmButton className="absolute top-[calc(5rem+env(safe-area-inset-top))] right-2.5 z-10 !bg-transparent md:top-28 md:right-7" />
      <div className="wrap relative pb-14 md:-mt-4 md:pb-10 md:text-center">
        <p style={order(5)} className="enter max-w-[21rem] text-lg text-mist md:mx-auto md:max-w-none md:text-xl">{site.description}</p>
        <div style={order(6)} className="enter mt-7 flex flex-col gap-3 sm:flex-row md:justify-center">
          <ButtonLink href="/reserve">RESERVE YOUR EXPERIENCE</ButtonLink>
          <ButtonLink href="/fleet" style="outline">EXPLORE THE FLEET</ButtonLink>
        </div>
        <div style={order(7)} className="enter mt-12 hidden text-left md:block"><BookingBar /></div>
      </div>
    </section>
  );
}
