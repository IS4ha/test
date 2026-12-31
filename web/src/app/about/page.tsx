import type { Metadata } from "next";
import road from "@/assets/road.webp";
import { Reveal } from "@/components/reveal";
import { ClosingCall, PageIntro, PictureBand, Promises, Story } from "@/components/sections";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "About Us", description: `${site.name} pairs exceptional vehicles with professional chauffeurs, starting in ${site.area}.` };

const steps = [
  ["You ask", "Tell us where, when and how many. It takes about a minute."],
  ["We check", "A person looks at the journey, the car and the driver, and sends you a price."],
  ["You decide", "Happy with it? Pay to confirm. If not, you owe nothing."],
  ["You arrive", "Your chauffeur is told everything you told us. You just get in."],
];

export default function AboutPage() {
  return (
    <>
      <PageIntro title="The moment of arrival"><p>{site.name} exists for the last hundred metres: the turn into the drive, the door, the first step out. We are starting in {site.area}.</p></PageIntro>
      <Story link={false} />
      <section className="on-ivory section bg-ivory text-obsidian" aria-labelledby="how">
        <div className="wrap">
          <h2 id="how" className="title">How it works</h2>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([t, d], i) => (
              <Reveal as="li" order={i} key={t} className="border-t border-obsidian pt-5"><h3 className="text-[1.75rem]">{t}</h3><p className="mt-3 text-ink-soft">{d}</p></Reveal>
            ))}
          </ol>
        </div>
      </section>
      <PictureBand still={road} alt="A dark SUV on a mountain road beside a lake, first light on the ridge" />
      <Promises />
      <ClosingCall />
    </>
  );
}
