import type { Metadata } from "next";
import { ClosingCall, ExperienceGallery, ExperienceList, PageIntro } from "@/components/sections";

export const metadata: Metadata = { title: "Experiences", description: "Airport transfers, corporate travel, weddings, special occasions, hourly hire and long journeys." };

export default function ExperiencesPage() {
  return (
    <>
      <PageIntro title="Experiences"><p>Start with the occasion. The car and the timing follow.</p></PageIntro>
      <div className="hidden pb-24 lg:block"><ExperienceGallery /></div>
      <section className="on-ivory section bg-ivory text-obsidian" aria-label="All experiences"><div className="wrap"><ExperienceList /></div></section>
      <ClosingCall />
    </>
  );
}
