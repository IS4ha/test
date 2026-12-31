import type { Metadata } from "next";
import { connection } from "next/server";
import { site } from "@/config/site";
import { sendRequest } from "@/features/booking/actions";
import { Reserve } from "@/features/booking/reserve";
import { config } from "@/server/config";

export const metadata: Metadata = { title: "Reserve a Vehicle", description: "Request a chauffeur-driven car. We confirm the car and the price before you pay." };

export default async function ReservePage() {
  await connection(); // The settings are read when someone visits, not when the site is built.
  return <div className="wrap pt-28 pb-24 md:pt-36 md:pb-32"><Reserve send={config().open ? sendRequest : undefined} test={site.preview} /></div>;
}
