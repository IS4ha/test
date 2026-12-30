"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { nav, site } from "@/config/site";
import { buttonClass } from "./button";
import { Icon } from "./icons";

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Header() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // A phone turned on its side, or a window made wider, no longer needs the menu.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const close = () => wide.matches && menu.current?.close();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  const close = () => menu.current?.close();
  const square = "inline-flex size-11 items-center justify-center";

  return (
    <header data-scrolled={scrolled}
      className="fixed inset-x-0 top-0 z-40 border-b border-transparent pt-[env(safe-area-inset-top)] transition-colors duration-300 data-[scrolled=true]:border-graphite data-[scrolled=true]:bg-obsidian/95">
      <div className="wrap flex h-16 items-center justify-between lg:h-20">
        <button type="button" className={`${square} -ml-2.5 lg:hidden`} aria-label="Open menu" aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}>
          <Icon name="menu" size={26} />
        </button>
        <Wordmark />
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex gap-7 xl:gap-10">
            {nav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={isActive(path, item.href) ? "page" : undefined}
                  className="inline-flex min-h-11 items-center border-b border-transparent text-[0.9375rem] transition-colors duration-200 hover:border-ivory/50 aria-[current=page]:border-gold">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="hidden items-center gap-6 lg:flex">
          <Link href="/login" className="inline-flex min-h-11 items-center text-[0.9375rem] hover:underline">Log in</Link>
          <Link href="/reserve" className={buttonClass("main", "!min-h-11 !px-5")}>Reserve a Vehicle</Link>
        </div>
        <Link href="/reserve" aria-label="Reserve a vehicle" className={`${square} -mr-2.5 lg:hidden`}>
          <Icon name="calendar" size={24} />
        </Link>
      </div>

      <dialog ref={menu} aria-label="Menu"
        className="m-0 h-dvh w-full bg-obsidian text-ivory open:flex open:flex-col backdrop:bg-obsidian">
        <div className="wrap flex h-16 shrink-0 items-center justify-between pt-[env(safe-area-inset-top)] box-content">
          <button type="button" className={`${square} -ml-2.5`} aria-label="Close menu" onClick={close}>
            <Icon name="close" size={24} />
          </button>
          <Wordmark onClick={close} />
          <span className="size-11 -mr-2.5" />
        </div>
        <nav aria-label="Menu" className="wrap grow overflow-y-auto pt-4">
          <ul>
            {[...nav, { label: "Log in", href: "/login" }].map((item) => (
              <li key={item.href} className="border-b border-graphite">
                <Link href={item.href} onClick={close} aria-current={isActive(path, item.href) ? "page" : undefined}
                  className="group flex min-h-[4.25rem] items-center font-display text-[1.75rem] font-light">
                  <span className="border-b-2 border-transparent group-aria-[current=page]:border-gold">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="wrap shrink-0 pt-4 pb-[max(20px,env(safe-area-inset-bottom))]">
          <Link href="/reserve" onClick={close} className={buttonClass("main", "w-full")}>Reserve a Vehicle</Link>
        </div>
      </dialog>
    </header>
  );
}

function Wordmark({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} aria-label={`${site.name}, home`}
      className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold tracking-[0.42em] lg:text-[1.0625rem]">
      <span className="-mr-[0.42em]">{site.wordmark}</span>
    </Link>
  );
}
