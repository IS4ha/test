import Image from "next/image";
import type { CSSProperties } from "react";
import car from "@/assets/hero-car.webp";
import { site } from "@/config/site";
import { BookingBar } from "@/features/booking/booking-bar";
import { ButtonLink } from "./button";

const order = (i: number) => ({ "--i": i }) as CSSProperties;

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
        <Image src={car} alt="A black supercar in a dark studio, headlights on" preload sizes="(min-width: 768px) 88vw, 142vw" className="hero-car h-auto w-full" />
        <Image src={car} alt="" aria-hidden sizes="(min-width: 768px) 88vw, 142vw" className="sweep pointer-events-none absolute inset-0 h-auto w-full" />
      </div>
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
