import { money, ukTime } from "@/features/booking/words";
import { StaffShell } from "@/features/staff/shell";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/staff";

const actions: Record<string, string> = {
  offer: "sent an offer for", decline: "declined", cancel: "cancelled", assign: "assigned a chauffeur to", block: "blocked out time for", unblock: "removed blocked time from",
  save_vehicle: "saved the car", save_driver: "saved the chauffeur", save_partner: "saved the partner", set_role: "changed the access of",
};

export default async function HistoryPage() {
  const staff = await requireAdmin();
  const rows = await db.history(staff.id);
  return (
    <StaffShell title="History" role={staff.role}>
      <p className="mb-6 max-w-2xl text-mist">The last 200 changes made by staff. This list cannot be edited or deleted.</p>
      <ul>
        {rows.map((r) => (
          <li key={r.id} className="grid gap-x-6 border-t border-graphite py-3 last:border-b sm:grid-cols-[15rem_1fr]">
            <span className="text-ash">{ukTime(r.at)}</span>
            <span className="[overflow-wrap:anywhere]">{r.who ?? "Someone who has left"} {actions[r.action] ?? r.action} {r.subject}
              {typeof r.details.total_pence === "number" && `, ${money(r.details.total_pence)}`}{typeof r.details.refund_pence === "number" && `, sending back ${money(r.details.refund_pence)}`}{r.action === "set_role" && `: ${r.details.role ?? "none"}`}</span>
          </li>
        ))}
      </ul>
    </StaffShell>
  );
}
