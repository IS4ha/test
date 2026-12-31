import type { Metadata } from "next";
import { FleetBrowser } from "@/components/fleet-browser";
import { Reveal } from "@/components/reveal";
import { ClosingCall, PageIntro } from "@/components/sections";
import { fleet, seats } from "@/content/fleet";

export const metadata: Metadata = { title: "Our Fleet", description: "Supercars, luxury SUVs and luxury saloons, always with a chauffeur." };

export default function FleetPage() {
  return (
    <>
      <PageIntro title="Our Fleet"><p>Three kinds of car. All of them come with a chauffeur.</p></PageIntro>
      <FleetBrowser />
      <section className="on-ivory section bg-ivory text-obsidian" aria-labelledby="compare">
        <div className="wrap">
          <h2 id="compare" className="title">Which one suits you?</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {fleet.map((v, i) => (
              <Reveal as="dl" order={i} key={v.slug} className="border-t border-obsidian pt-5">
                <dt className="font-display text-2xl font-light">{v.category}</dt>
                <dd className="mt-3">{seats(v.passengers)}</dd>
                <dd>{v.luggage}</dd>
                <dd className="mt-3 text-ink-soft">Good for {v.suits.join(", ").toLowerCase()}</dd>
              </Reveal>
            ))}
          </div>
          <p className="mt-10 text-sm text-ink-soft">Example vehicles. Passenger and luggage figures are typical for the category and will be replaced by those of each confirmed car.</p>
        </div>
      </section>
      <ClosingCall />
    </>
  );
}
