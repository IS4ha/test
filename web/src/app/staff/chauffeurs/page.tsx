import { saveDriver } from "@/features/staff/actions";
import { Choice, Field, StaffForm, Tick } from "@/features/staff/form";
import { Fold, StaffShell } from "@/features/staff/shell";
import { TimeOff } from "@/features/staff/time-off";
import { db, type Driver, type Partner, type Vehicle } from "@/server/db";
import { requireStaff } from "@/server/staff";

export default async function ChauffeursPage({ searchParams }: PageProps<"/staff/chauffeurs">) {
  const staff = await requireStaff();
  const [drivers, cars, partners, { saved }] = await Promise.all([db.drivers(staff.id), db.vehicles(staff.id), db.partners(staff.id), searchParams]);
  const admin = staff.role === "admin";
  const real = cars.filter((v) => !v.is_demo && v.status !== "retired");
  return (
    <StaffShell title="Chauffeurs" role={staff.role} saved={saved === "1"}>
      {drivers.length === 0 && <p className="text-mist">No chauffeurs yet.</p>}
      <ul>
        {drivers.map((d) => (
          <li key={d.id} className="border-t border-graphite py-5 last:border-b">
            <p className="flex flex-wrap gap-x-6"><span className="font-semibold">{d.name}</span><a href={`tel:${d.phone.replace(/[^\d+]/g, "")}`} className="underline decoration-gold underline-offset-4">{d.phone}</a>
              <span className="text-ash">{d.partner_name ? `From ${d.partner_name}` : "Works for us"}{!d.active && ", not active"}{!d.can_sign_in && ", no sign-in yet"}</span></p>
            <p className="mt-1 text-mist">Drives: {real.filter((v) => d.vehicles.includes(v.id)).map((v) => v.name).join(", ") || "no cars yet"}</p>
            {(!d.licence_number || !d.licence_expires) && <p className="mt-1 text-error-dark">Add the driver licence before giving them a journey.</p>}
            <TimeOff kind="driver" id={d.id} name={d.name} blocks={d.blocks} />
            {admin && <Fold title="Change" label={d.name}><DriverForm driver={d} cars={real} partners={partners} /></Fold>}
          </li>
        ))}
      </ul>
      {admin ? <><h2 className="mt-14 mb-4 text-3xl">Add a chauffeur</h2><DriverForm cars={real} partners={partners} /></> : <p className="mt-8 text-ash">Only an administrator can add or change chauffeurs.</p>}
    </StaffShell>
  );
}

function DriverForm({ driver: d, cars, partners }: { driver?: Driver; cars: Vehicle[]; partners: Partner[] }) {
  const p = d?.id ?? "new";
  return (
    <StaffForm action={saveDriver} label={d ? `Change ${d.name}` : "Add a chauffeur"} submit="Save" waiting="Saving">
      <input type="hidden" name="id" value={d?.id ?? ""} />
      <Field id={`${p}-name`} name="name" label="Name customers will see" required maxLength={100} defaultValue={d?.name} wide />
      <Field id={`${p}-phone`} name="phone" label="Phone" type="tel" required defaultValue={d?.phone} />
      <Field id={`${p}-email`} name="email" label="Email" type="email" required defaultValue={d?.email} />
      <Field id={`${p}-licence`} name="licence_number" label="Council driver licence number" maxLength={50} defaultValue={d?.licence_number ?? ""} />
      <Field id={`${p}-ends`} name="licence_expires" label="Licence ends" type="date" defaultValue={d?.licence_expires ?? ""} />
      <Choice id={`${p}-partner`} name="partner_id" label="Works for" wide defaultValue={d?.partner_id ?? ""} options={[{ value: "", label: "Us" }, ...partners.map((x) => ({ value: x.id, label: x.name }))]} />
      <fieldset className="mt-3 sm:col-span-2">
        <legend className="px-4 font-semibold">Cars they may drive</legend>
        {cars.length === 0 && <p className="px-4 text-ink-soft">Add a real car first.</p>}
        {cars.map((v) => <Tick key={v.id} name="vehicles" value={v.id} label={v.name} defaultChecked={d?.vehicles.includes(v.id)} />)}
      </fieldset>
      <Tick name="active" label="Active. Untick when they stop working with you." defaultChecked={d?.active ?? true} />
    </StaffForm>
  );
}
