import Link from "next/link";
import { ukTime } from "@/features/booking/words";
import { StaffShell } from "@/features/staff/shell";
import { statusNames } from "@/features/staff/styles";
import { db } from "@/server/db";
import { requireStaff } from "@/server/staff";

export default async function StaffPage() {
  const staff = await requireStaff();
  const bookings = await db.staffBookings(staff.id);
  const waiting = bookings.filter((b) => b.status === "requested");
  const rest = bookings.filter((b) => b.status !== "requested");
  return (
    <StaffShell role={staff.role} title={waiting.length === 0 ? "Nothing to answer" : waiting.length === 1 ? "1 request to answer" : `${waiting.length} requests to answer`}>
      <List rows={waiting} />
      <h2 className="mt-14 mb-4 text-3xl">Everything else</h2>
      {rest.length ? <List rows={rest} /> : <p className="text-ash">Answered requests and bookings will appear here.</p>}
    </StaffShell>
  );
}

function List({ rows }: { rows: Awaited<ReturnType<typeof db.staffBookings>> }) {
  return (
    <ul>
      {rows.map((b) => (
        <li key={b.id} className="border-t border-graphite last:border-b">
          <Link href={`/staff/bookings/${b.id}`} className="grid gap-1 py-4 transition-colors duration-200 hover:bg-charcoal sm:grid-cols-[13rem_1fr_12rem] sm:gap-6 sm:px-3">
            <span className="font-semibold">{ukTime(b.pickup_at)}</span>
            <span className="min-w-0 [overflow-wrap:anywhere]">{b.pickup}{b.destination && ` to ${b.destination}`}<span className="block text-sm text-ash">{b.name}, {b.reference}{b.vehicle_name && `, ${b.vehicle_name}`}{b.status === "confirmed" && <strong className="font-semibold text-gold">, needs a chauffeur</strong>}</span></span>
            <span className={b.status === "requested" ? "text-gold" : "text-mist"}>{statusNames[b.status]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
