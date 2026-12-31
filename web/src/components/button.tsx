import Link from "next/link";
import type { ReactNode } from "react";

const styles = {
  main: "bg-ivory text-obsidian hover:bg-white",
  outline: "fill-up border border-current hover:text-obsidian",
  dark: "bg-obsidian text-ivory hover:bg-graphite",
} as const;

export function buttonClass(style: keyof typeof styles = "main", className = "") {
  return `inline-flex min-h-14 items-center justify-center gap-3 px-7 text-center text-[0.9375rem] font-semibold tracking-wide transition-[color,background-color,background-size,border-color,scale] duration-300 motion-safe:active:scale-[0.98] ${styles[style]} ${className}`;
}

export function ButtonLink({ href, style, className, children }: {
  href: string; style?: keyof typeof styles; className?: string; children: ReactNode;
}) {
  return <Link href={href} className={buttonClass(style, className)}>{children}</Link>;
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="group inline-flex min-h-11 items-center gap-3 font-semibold">
      <span className="border-b border-gold pb-0.5">{children}</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"
        className="transition-transform duration-200 group-hover:translate-x-1"><path d="M4 12h16M14 6l6 6-6 6" /></svg>
    </Link>
  );
}
