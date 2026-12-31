import { categoryName } from "@/features/booking/words";
import { saveVehicle } from "@/features/staff/actions";
import { Choice, Field, StaffForm, Tick } from "@/features/staff/form";
import { Fold, StaffShell } from "@/features/staff/shell";
import { TimeOff } from "@/features/staff/time-off";
import { db, type Partner, type Vehicle } from "@/server/db";
import { requireStaff } from "@/server/staff";

const states = { draft: "Not published", published: "Published", retired: "Retired" };

export default async function VehiclesPage({ searchParams }: PageProps<"/staff/vehicles">) {
  const staff = await requireStaff();
  const [cars, partners, { saved }] = await Promise.all([db.vehicles(staff.id), db.partners(staff.id), searchParams]);
  const admin = staff.role === "admin";
  return (
    <StaffShell title="Cars" role={staff.role} saved={saved === "1"}>
      {cars.length === 0 && <p className="text-mist">No cars yet.</p>}
      <ul>
        {cars.map((v) => (
          <li key={v.id} className="border-t border-graphite py-5 last:border-b">
            <p className="flex flex-wrap gap-x-6"><span className="font-semibold">{v.name}</span>
              <span className="text-ash">{categoryName(v.category)}, {v.passengers} passengers, {v.cases} cases{v.partner_name && `, from ${v.partner_name}`}</span>
              <span className={v.status === "published" && !v.is_demo ? "text-gold" : "text-mist"}>{states[v.status]}{v.is_demo && ", example only"}</span></p>
            {!v.is_demo && (!v.licence_number || !v.licence_expires || !v.insurance_expires) && <p className="mt-1 text-error-dark">Add the licence and insurance dates before it can carry anyone.</p>}
            <TimeOff kind="vehicle" id={v.id} name={v.name} blocks={v.blocks} />
            {admin && <Fold title="Change" label={v.name}><CarForm car={v} partners={partners} /></Fold>}
          </li>
        ))}
      </ul>
      {admin ? <><h2 className="mt-14 mb-4 text-3xl">Add a car</h2><CarForm partners={partners} /></> : <p className="mt-8 text-ash">Only an administrator can add or change cars.</p>}
    </StaffShell>
  );
}

function CarForm({ car, partners }: { car?: Vehicle; partners: Partner[] }) {
  const p = car?.id ?? "new";
  return (
    <StaffForm action={saveVehicle} label={car ? `Change ${car.name}` : "Add a car"} submit="Save" waiting="Saving">
      <input type="hidden" name="id" value={car?.id ?? ""} />
      <Field id={`${p}-name`} name="name" label="Name customers will see" required maxLength={100} defaultValue={car?.name} wide />
      <Choice id={`${p}-category`} name="category" label="Type" defaultValue={car?.category} options={["luxury-saloons", "luxury-suvs", "supercars"].map((value) => ({ value, label: categoryName(value) }))} />
      <Choice id={`${p}-status`} name="status" label="State" defaultValue={car?.status ?? "draft"} options={Object.entries(states).map(([value, label]) => ({ value, label }))} />
      <Field id={`${p}-passengers`} name="passengers" label="Passengers, not counting the driver" type="number" min={1} max={8} required defaultValue={car?.passengers} />
      <Field id={`${p}-cases`} name="cases" label="Large cases" type="number" min={0} max={12} required defaultValue={car?.cases} />
      <Field id={`${p}-registration`} name="registration" label="Registration" maxLength={12} autoComplete="off" defaultValue={car?.registration ?? ""} />
      <Choice id={`${p}-partner`} name="partner_id" label="Owned by" defaultValue={car?.partner_id ?? ""} options={[{ value: "", label: "Us" }, ...partners.map((x) => ({ value: x.id, label: x.name }))]} />
      <Field id={`${p}-licence`} name="licence_number" label="Council vehicle licence number" maxLength={50} defaultValue={car?.licence_number ?? ""} wide />
      <Field id={`${p}-licence-ends`} name="licence_expires" label="Licence ends" type="date" defaultValue={car?.licence_expires ?? ""} />
      <Field id={`${p}-insurance-ends`} name="insurance_expires" label="Insurance ends" type="date" defaultValue={car?.insurance_expires ?? ""} />
      <Tick name="is_demo" label="Example only. It can never be booked." defaultChecked={car?.is_demo ?? true} />
    </StaffForm>
  );
}
