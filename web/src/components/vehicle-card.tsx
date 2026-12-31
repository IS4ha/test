import Image from "next/image";
import Link from "next/link";
import { seats, type Vehicle } from "@/content/fleet";
import { Icon } from "./icons";

export function ExampleTag({ children = "Example vehicle" }: { children?: string }) {
  return <span className="absolute top-3 left-3 bg-obsidian/85 px-3 py-1 text-[0.8125rem] text-ivory">{children}</span>;
}

export function VehicleCard({ vehicle: v }: { vehicle: Vehicle }) {
  return (
    <article className="on-ivory group relative flex h-full flex-col bg-ivory text-obsidian">
      <div className="sheen relative overflow-hidden">
        <Image src={v.image} alt={v.alt} sizes="(min-width: 1024px) 33vw, 86vw"
          className="aspect-[11/5] w-full object-cover object-[50%_70%] transition-transform duration-700 ease-arrive motion-safe:group-hover:scale-[1.03]" />
        {v.isDemo && <ExampleTag />}
      </div>
      <div className="flex grow flex-col p-5 sm:p-6 lg:p-7">
        <h3 className="text-[1.75rem]">{v.category}</h3>
        <p className="mt-2 text-ink-soft">{v.summary}</p>
        <Specs vehicle={v} />
        <p className="mt-auto flex items-center justify-between gap-2 whitespace-nowrap border-t border-obsidian/15 pt-4 text-[0.9375rem]">
          <span className="text-ink-soft">Quote on request</span>
          <Link href={`/fleet/${v.slug}`} className="inline-flex min-h-11 items-center gap-1.5 font-semibold after:absolute after:inset-0">
            View {v.plural} <Icon name="arrow" size={18} />
          </Link>
        </p>
      </div>
    </article>
  );
}

export function Specs({ vehicle: v, className = "my-5" }: { vehicle: Vehicle; className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem] font-medium ${className}`}>
      <li className="flex items-center gap-2"><Icon name="people" size={20} />{seats(v.passengers)}</li>
      <li className="flex items-center gap-2"><Icon name="bag" size={20} />{v.luggage}</li>
    </ul>
  );
}
