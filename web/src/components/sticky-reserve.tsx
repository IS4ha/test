"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonClass } from "./button";

/** Phones only: keeps the main action in thumb reach once the opening buttons have scrolled away. */
export function StickyReserve() {
  const path = usePathname();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const update = () => {
      const nearEnd = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 700;
      setShow(window.scrollY > window.innerHeight * 0.9 && !nearEnd);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [path]);

  if (["/reserve", "/booking", "/staff", "/driver", "/partner", "/account"].some((p) => path.startsWith(p))) return null;
  return (
    <div inert={!show} className={`fixed inset-x-0 bottom-0 z-30 border-t border-graphite bg-obsidian/95 px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] transition-transform duration-300 ease-arrive lg:hidden ${show ? "" : "translate-y-full"}`}>
      <Link href="/reserve" className={buttonClass("main", "w-full !min-h-13")}>Reserve a Vehicle</Link>
    </div>
  );
}
