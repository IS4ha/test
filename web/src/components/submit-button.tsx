"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "./button";

/** Shows that something is happening, and cannot be pressed twice. */
export function SubmitButton({ children, waiting, style = "dark", className = "" }: {
  children: ReactNode; waiting: string; style?: "main" | "outline" | "dark"; className?: string;
}) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={buttonClass(style, `disabled:opacity-60 ${className}`)}>{pending ? waiting : children}</button>;
}
