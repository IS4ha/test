import { savePartner } from "@/features/staff/actions";
import { Field, StaffForm, Tick } from "@/features/staff/form";
import { Fold, StaffShell } from "@/features/staff/shell";
import { db, type Partner } from "@/server/db";
import { requireAdmin } from "@/server/staff";

export default async function PartnersPage({ searchParams }: PageProps<"/staff/partners">) {
  const staff = await requireAdmin();
  const [partners, { saved }] = await Promise.all([db.partners(staff.id), searchParams]);
  return (
    <StaffShell title="Partners" role={staff.role} saved={saved === "1"}>
      <p className="max-w-2xl text-mist">A partner lends you cars and earns a share of each journey. The share is fixed when you assign the chauffeur, so a later change affects new journeys only.</p>
      <ul className="mt-6">
        {partners.map((p) => (
          <li key={p.id} className="border-t border-graphite py-5 last:border-b">
            <p className="flex flex-wrap gap-x-6"><span className="font-semibold">{p.name}</span><span className="text-ash">Earns {p.share_bp / 100}%{!p.active && ", not active"}</span></p>
            <Fold title="Change" label={p.name}><PartnerForm partner={p} /></Fold>
          </li>
        ))}
      </ul>
      <h2 className="mt-14 mb-4 text-3xl">Add a partner</h2>
      <PartnerForm />
    </StaffShell>
  );
}

function PartnerForm({ partner: p }: { partner?: Partner }) {
  const k = p?.id ?? "new";
  return (
    <StaffForm action={savePartner} label={p ? `Change ${p.name}` : "Add a partner"} submit="Save" waiting="Saving">
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <Field id={`${k}-name`} name="name" label="Name" required maxLength={100} defaultValue={p?.name} />
      <Field id={`${k}-share`} name="share" label="Their share of the full price (%)" required inputMode="decimal" autoComplete="off" defaultValue={p ? String(p.share_bp / 100) : undefined} />
      <Tick name="active" label="Active. Untick to close their sign-in." defaultChecked={p?.active ?? true} />
    </StaffForm>
  );
}
