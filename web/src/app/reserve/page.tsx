import type { Metadata } from "next";
import { Reserve } from "@/features/booking/reserve";

export const metadata: Metadata = { title: "Reserve a Vehicle", description: "Request a chauffeur-driven car. We confirm the car and the price before you pay." };

export default function ReservePage() {
  return <div className="wrap pt-28 pb-24 md:pt-36 md:pb-32"><Reserve /></div>;
}
