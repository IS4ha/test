import type { Metadata } from "next";
import Image from "next/image";
import interior from "@/assets/interior.webp";
import { ClosingCall, ExperienceList, PageIntro } from "@/components/sections";

export const metadata: Metadata = { title: "Experiences", description: "Airport transfers, corporate travel, weddings, special occasions, hourly hire and long journeys." };

export default function ExperiencesPage() {
  return (
    <>
      <PageIntro title="Experiences"><p>Start with the occasion. The car and the timing follow.</p></PageIntro>
      <Image src={interior} alt="Cream leather rear seats of a luxury saloon at night, rain on the window" sizes="100vw" loading="eager" className="mx-auto aspect-[16/9] w-full max-w-[1360px] object-cover md:aspect-[5/2]" />
      <section className="on-ivory section bg-ivory text-obsidian" aria-label="All experiences"><div className="wrap"><ExperienceList /></div></section>
      <ClosingCall />
    </>
  );
}
