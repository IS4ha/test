import { redirect } from "next/navigation";
import { homeOf, requireWorker } from "@/server/staff";

/** Sends each person to the page for their job after signing in. */
export default async function HomePage() {
  redirect(homeOf((await requireWorker()).role));
}
