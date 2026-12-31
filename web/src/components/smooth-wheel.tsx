"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Turns the steps of a mouse wheel into one glide on the public pages. Phones and tablets already scroll smoothly,
 * so they never load it, and neither does anyone who prefers less movement.
 */
export function SmoothWheel() {
  const off = /^\/(staff|driver|partner|account|booking)(\/|$)/.test(usePathname());
  useEffect(() => {
    if (off || !matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let stop = () => {};
    let gone = false;
    import("lenis").then(({ default: Lenis }) => {
      if (gone) return;
      const lenis = new Lenis({ autoRaf: true, lerp: 0.12, stopInertiaOnNavigate: true, prevent: (node) => node.nodeName === "DIALOG" });
      stop = () => lenis.destroy();
    }).catch(() => { /* ordinary scrolling carries on */ });
    return () => { gone = true; stop(); };
  }, [off]);
  return null;
}
