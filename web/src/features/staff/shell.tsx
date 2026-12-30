import Link from "next/link";
import type { ReactNode } from "react";
import { site } from "@/config/site";
import { signOut } from "./actions";

export function StaffShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="wrap pt-28 pb-24 md:pt-36">
      <nav aria-label="Staff" className="flex flex-wrap items-center gap-x-8 border-b border-graphite pb-3">
        <Link href="/staff" className="inline-flex min-h-11 items-center">Bookings</Link>
        <Link href="/staff/vehicles" className="inline-flex min-h-11 items-center">Cars</Link>
        <form action={signOut} className="ml-auto"><button type="submit" className="min-h-11 text-ash hover:text-ivory">Sign out</button></form>
      </nav>
      {site.preview && <p className="mt-6 border border-gold px-4 py-2 text-sm">Test website. Use made-up customers only, and test payment cards.</p>}
      <h1 className="title mt-8 [overflow-wrap:anywhere]">{title}</h1>
      <div className="mt-8">{children}</div>
    </div>
  );
}
