import type { Experience } from "@/content/experiences";
import { fleet } from "@/content/fleet";
import { ClosingCall, PageIntro } from "./sections";
import { VehicleCard } from "./vehicle-card";

export function ExperienceView({ experience: e }: { experience: Experience }) {
  return (
    <>
      <PageIntro title={e.title}><p>{e.intro} {e.summary}</p></PageIntro>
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
