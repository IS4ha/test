import Link from "next/link";
import { nav, site } from "@/config/site";
import { Monogram } from "./icons";

const link = "inline-flex min-h-11 items-center text-mist hover:text-ivory hover:underline";

export function Footer() {
  return (
    <footer className="border-t border-graphite bg-obsidian">
      <div className="wrap grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr] md:py-20">
        <div>
          <Monogram height={34} />
          <p className="mt-6 max-w-xs font-display text-2xl leading-snug font-light">{site.tagline}, starting in {site.area}.</p>
        </div>
        <nav aria-label="Footer">
          <ul>
            {nav.map((i) => <li key={i.href}><Link className={link} href={i.href}>{i.label}</Link></li>)}
            <li><Link className={link} href="/login">Log in</Link></li>
          </ul>
        </nav>
        <address className="space-y-3 pt-2 text-mist not-italic">
          <p>{site.phone}</p>
          <p>{site.email}</p>
          <p>{site.address}</p>
          <p>{site.hours}</p>
        </address>
      </div>
      <div className="wrap flex flex-col gap-3 border-t border-graphite py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-sm text-ash md:flex-row md:items-center md:justify-between">
        <p>{site.company}<br />{site.licence}</p>
        {site.preview && <p className="max-w-md">Preview website. The vehicles, people and pictures are computer-made examples and cannot be booked yet.</p>}
        <p className="flex gap-6">
          <Link className={link} href="/privacy">Privacy</Link>
          <Link className={link} href="/terms">Terms</Link>
        </p>
      </div>
    </footer>
  );
}
