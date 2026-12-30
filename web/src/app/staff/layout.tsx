import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Staff", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function StaffLayout({ children }: { children: ReactNode }) {
  await connection(); // Never built in advance: every page depends on who is asking.
  return children;
}
