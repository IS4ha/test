import { SubmitButton } from "@/components/submit-button";
import { invitePerson, removePerson } from "@/features/staff/actions";
import { Choice, Field, StaffForm } from "@/features/staff/form";
import { Fold, StaffShell } from "@/features/staff/shell";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/staff";

const names = { admin: "Administrator", dispatcher: "Office", driver: "Chauffeur", partner: "Partner" };

export default async function PeoplePage({ searchParams }: PageProps<"/staff/people">) {
  const staff = await requireAdmin();
  const [people, drivers, partners, { saved }] = await Promise.all([db.people(staff.id), db.drivers(staff.id), db.partners(staff.id), searchParams]);
  const jobs = [
    { value: "dispatcher", label: "Office: answers requests and assigns chauffeurs" },
    { value: "admin", label: "Administrator: everything, including people and cars" },
    ...drivers.filter((d) => d.active && !d.can_sign_in).map((d) => ({ value: `driver:${d.id}`, label: `Chauffeur: ${d.name}` })),
    ...partners.filter((p) => p.active).map((p) => ({ value: `partner:${p.id}`, label: `Partner: ${p.name}` })),
  ];
  return (
    <StaffShell title="People" role={staff.role} saved={saved === "1"}>
      <ul>
        {people.map((p) => (
          <li key={p.user_id} className="border-t border-graphite py-5 last:border-b">
            <p className="flex flex-wrap gap-x-6"><span className="font-semibold [overflow-wrap:anywhere]">{p.email}</span><span className="text-ash">{names[p.role]}{p.works_as && `, ${p.works_as}`}{p.user_id === staff.id && ", you"}</span></p>
            {p.user_id !== staff.id && (
              <Fold title="Take away access" label={`from ${p.email}`}>
                <form action={removePerson.bind(null, p.user_id)}><p className="mb-4">They will not be able to open any work page, starting now. You can invite them again.</p><SubmitButton waiting="Removing" style="outline">Yes, take away access</SubmitButton></form>
              </Fold>
            )}
          </li>
        ))}
      </ul>
      <h2 className="mt-14 mb-4 text-3xl">Invite someone</h2>
      <p className="mb-6 max-w-2xl text-mist">They get an email to choose a password, then set up a code from their phone. Add chauffeurs and partners on their own pages first.</p>
      <StaffForm action={invitePerson} label="Invite someone" submit="Send the invitation" waiting="Sending">
        <Field id="invite-email" name="email" label="Their email" type="email" required autoComplete="off" wide />
        <Choice id="invite-job" name="job" label="What they do" placeholder="Choose" options={jobs} wide />
      </StaffForm>
    </StaffShell>
  );
}
