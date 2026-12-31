import type { Metadata } from "next";
import { connection } from "next/server";
import { PrivacyView } from "@/components/privacy-view";
import { config } from "@/server/config";

export const metadata: Metadata = { title: "Privacy" };

export default async function Page() {
  await connection();
  return <PrivacyView open={config().open} />;
}
