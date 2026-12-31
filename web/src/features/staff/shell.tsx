import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/config/site";
import type { Role } from "@/server/db";
import { signOut } from "./actions";

const pages: { href: string; label: string; roles: Role[] }[] = [
  { href: "/staff", label: "Bookings", roles: ["dispatcher", "admin"] },
  { href: "/staff/vehicles", label: "Cars", roles: ["dispatcher", "admin"] },
  { href: "/staff/chauffeurs", label: "Chauffeurs", roles: ["dispatcher", "admin"] },
  { href: "/staff/partners", label: "Partners", roles: ["admin"] },
  { href: "/staff/people", label: "People", roles: ["admin"] },
  { href: "/staff/history", label: "History", roles: ["admin"] },
];

/** Every signed-in work page. The menu only shows what a role may open; each page checks for itself. */
export function StaffShell({ title, role, saved, children }: { title: string; role: Role; saved?: boolean; children: ReactNode }) {
  return (
    <div className="wrap pt-28 pb-24 md:pt-36">
      <nav aria-label="Work" className="flex flex-wrap items-center gap-x-7 border-b border-graphite pb-3">
        {pages.filter((p) => p.roles.includes(role)).map((p) => <Link key={p.href} href={p.href} className="inline-flex min-h-11 items-center transition-colors duration-200 hover:text-gold">{p.label}</Link>)}
        <form action={signOut} className="ml-auto"><button type="submit" className="min-h-11 text-ash transition-colors duration-200 hover:text-ivory">Sign out</button></form>
      </nav>
      {site.preview && <p className="mt-6 border border-gold px-4 py-2 text-sm">Test website. Use made-up people only, and test payment cards.</p>}
      <h1 className="title mt-8 [overflow-wrap:anywhere]">{title}</h1>
      <p role="status" className={saved ? "mt-4 text-gold" : ""}>{saved && "Saved."}</p>
      <div className="mt-8">{children}</div>
    </div>
  );
}

/** A section that opens on a press, for work that should not happen by accident. */
export function Fold({ title, label, children }: { title: string; label?: string; children: ReactNode }) {
  return (
    <details className="mt-4">
      <summary className="inline-flex min-h-11 items-center underline decoration-gold underline-offset-4">{title}{label && <span className="sr-only"> {label}</span>}</summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}
