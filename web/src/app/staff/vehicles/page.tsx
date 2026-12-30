import { FieldBox } from "@/features/booking/fields";
import { categoryName } from "@/features/booking/words";
import { saveVehicle } from "@/features/staff/actions";
import { StaffForm } from "@/features/staff/form";
import { StaffShell } from "@/features/staff/shell";
import { field } from "@/features/staff/styles";
import { db, type Vehicle } from "@/server/db";
import { requireStaff } from "@/server/staff";

const states = { draft: "Not published", published: "Published", retired: "Retired" };

export default async function VehiclesPage({ searchParams }: PageProps<"/staff/vehicles">) {
  const staff = await requireStaff();
  const cars = await db.vehicles(staff.id);
  const saved = (await searchParams).saved === "1";
  const admin = staff.role === "admin";
  return (
    <StaffShell title="Cars">
      <p role="status" className="text-gold">{saved && "Saved."}</p>
      {cars.length === 0 && <p className="text-mist">No cars yet.</p>}
      <ul>
        {cars.map((v) => (
          <li key={v.id} className="border-t border-graphite py-3 last:border-b">
            <p className="flex flex-wrap gap-x-6"><span className="font-semibold">{v.name}</span><span className="text-ash">{categoryName(v.category)}, {v.passengers} passengers, {v.cases} cases</span>
              <span className={v.status === "published" && !v.is_demo ? "text-gold" : "text-mist"}>{states[v.status]}{v.is_demo && ", example only"}</span></p>
            {admin && <details><summary className="inline-flex min-h-11 items-center underline decoration-gold underline-offset-4">Change<span className="sr-only"> {v.name}</span></summary><CarForm car={v} /></details>}
          </li>
        ))}
      </ul>
      {admin ? <><h2 className="mt-14 mb-4 text-3xl">Add a car</h2><CarForm /></> : <p className="mt-8 text-ash">Only an administrator can add or change cars.</p>}
    </StaffShell>
  );
}

function CarForm({ car }: { car?: Vehicle }) {
  const p = car?.id ?? "new";
  return (
    <StaffForm action={saveVehicle} label={car ? `Change ${car.name}` : "Add a car"} submit="Save" waiting="Saving">
      <input type="hidden" name="id" value={car?.id ?? ""} />
      <FieldBox id={`${p}-name`} label="Name customers will see" className="sm:col-span-2"><input id={`${p}-name`} name="name" required maxLength={100} defaultValue={car?.name} className={field} /></FieldBox>
      <FieldBox id={`${p}-category`} label="Type"><select id={`${p}-category`} name="category" defaultValue={car?.category} className={field}>{["luxury-saloons", "luxury-suvs", "supercars"].map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}</select></FieldBox>
      <FieldBox id={`${p}-status`} label="State"><select id={`${p}-status`} name="status" defaultValue={car?.status ?? "draft"} className={field}>{Object.entries(states).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></FieldBox>
      <FieldBox id={`${p}-passengers`} label="Passengers, not counting the driver"><input id={`${p}-passengers`} name="passengers" type="number" min={1} max={8} required defaultValue={car?.passengers} className={field} /></FieldBox>
      <FieldBox id={`${p}-cases`} label="Large cases"><input id={`${p}-cases`} name="cases" type="number" min={0} max={12} required defaultValue={car?.cases} className={field} /></FieldBox>
      <FieldBox id={`${p}-licence`} label="Vehicle licence number (never shown to customers)" className="sm:col-span-2"><input id={`${p}-licence`} name="licence_number" maxLength={50} defaultValue={car?.licence_number ?? ""} className={field} /></FieldBox>
      <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 sm:col-span-2"><input type="checkbox" name="is_demo" defaultChecked={car?.is_demo ?? true} className="size-5 accent-obsidian" />Example only. It can never be booked.</label>
    </StaffForm>
  );
}
