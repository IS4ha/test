import type { Metadata } from "next";
import { TextLink } from "@/components/button";
import { PageIntro } from "@/components/sections";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Contact", description: `How to reach ${site.name}.` };

export default function ContactPage() {
  const rows = [["Phone", site.phone], ["Email", site.email], ["Hours", site.hours], ["Address", site.address], ["Company", site.company], ["Licence", site.licence]];
  return (
    <>
      <PageIntro title="Contact"><p>A question about a journey, a car or a date? Speak to a person.</p></PageIntro>
      <div className="wrap grid gap-14 pb-24 lg:grid-cols-[1.3fr_1fr] lg:gap-24 lg:pb-36">
        <dl className="border-t border-graphite">
          {rows.map(([k, v]) => <div key={k} className="grid gap-1 border-b border-graphite py-6 sm:grid-cols-[160px_1fr]"><dt className="text-ash">{k}</dt><dd className="text-xl">{v}</dd></div>)}
        </dl>
        <div className="self-start bg-charcoal p-8 lg:p-10">
          <h2 className="text-3xl">Planning a journey?</h2>
          <p className="mt-4 text-mist">The request form asks everything we need to give you a price.</p>
          <div className="mt-6"><TextLink href="/reserve">Reserve a vehicle</TextLink></div>
        </div>
      </div>
    </>
  );
}
