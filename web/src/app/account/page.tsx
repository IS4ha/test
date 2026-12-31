import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/button";
import { leaveAccount } from "@/features/account/actions";
import { ukTime } from "@/features/booking/words";
import { db } from "@/server/db";
import { accountEmail } from "@/server/guest";

export const metadata: Metadata = { title: "Your bookings", robots: { index: false, follow: false }, referrer: "no-referrer" };

const words = {
  requested: "Being checked", awaiting_payment: "Ready to pay", confirmed: "Booked", assigned: "Booked, chauffeur chosen", in_progress: "On the road",
  completed: "Finished", declined: "Not possible", expired: "Ran out of time", cancelled: "Cancelled",
};

export default async function AccountPage() {
  const email = await accountEmail();
  if (!email) redirect("/login");
  const all = await db.bookingsFor(email);
  const live = all.filter((b) => ["requested", "awaiting_payment", "confirmed", "assigned", "in_progress"].includes(b.status)).reverse();
  const past = all.filter((b) => !live.includes(b));
  const groups = [["Coming up", live], ["Earlier", past]] as const;
  return (
    <div className="wrap pt-36 pb-32 md:pt-48">
      <h1 className="title">Your bookings</h1>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 text-ash"><span className="[overflow-wrap:anywhere]">{email}</span>
        <form action={leaveAccount}><button type="submit" className="min-h-11 underline decoration-gold underline-offset-4">Sign out</button></form></div>
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title} className="mt-12" aria-label={title}>
          <h2 className="mb-4 text-3xl">{title}</h2>
          <ul>
            {list.map((b) => (
              <li key={b.id} className="border-t border-graphite last:border-b">
                <Link href={`/booking/${b.reference}`} className="grid gap-1 py-5 transition-colors duration-200 hover:bg-charcoal sm:grid-cols-[15rem_1fr_13rem] sm:gap-6 sm:px-3">
                  <span className="font-semibold">{ukTime(b.pickup_at)}</span>
                  <span className="min-w-0 [overflow-wrap:anywhere]">{b.pickup}{b.destination && ` to ${b.destination}`}<span className="block text-sm text-ash">{b.reference}{b.vehicle_name && `, ${b.vehicle_name}`}</span></span>
                  <span className={b.status === "awaiting_payment" ? "font-semibold text-gold" : "text-mist"}>{words[b.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {all.length === 0 && <p className="mt-10 text-mist">There are no bookings for this address.</p>}
      <div className="mt-12"><ButtonLink href="/reserve">Reserve a Vehicle</ButtonLink></div>
    </div>
  );
}
