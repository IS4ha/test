"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/button";
import { setDraft } from "./draft";
import type { Draft } from "./schema";

/** Opens the request form with the vehicle or occasion on this page already chosen. */
export function ReserveLink({ choose, style, className, children }: {
  choose: Partial<Pick<Draft, "vehicle" | "journeyType">>; style?: "main" | "dark"; className?: string; children: ReactNode;
}) {
  return <Link href="/reserve" onClick={() => setDraft(choose)} className={buttonClass(style, className)}>{children}</Link>;
}
