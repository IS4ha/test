"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const folder = process.env.NEXT_PUBLIC_FILMS ?? "/films";
const key = "films";
const listeners = new Set<() => void>();
let choice: "play" | "still" | undefined;

/** Films stay still for people who prefer less movement or are saving data, until they press play. */
function moving() {
  if (!choice) {
    try { const saved = localStorage.getItem(key); if (saved === "play" || saved === "still") choice = saved; } catch { /* storage is off */ }
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    choice ??= saving || matchMedia("(prefers-reduced-motion: reduce)").matches ? "still" : "play";
  }
  return choice === "play";
}

function choose(play: boolean) {
  choice = play ? "play" : "still";
  try { localStorage.setItem(key, choice); } catch { /* storage is off */ }
  listeners.forEach((tell) => tell());
}

const useMoving = () => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell); }, moving, () => false);

/** One choice for every moving picture on the site. */
export function FilmButton({ className = "" }: { className?: string }) {
  const play = useMoving();
  return (
    <button type="button" data-moving={play} onClick={() => choose(!play)} aria-label={play ? "Pause moving pictures" : "Play moving pictures"}
      className={`film-button grid size-11 place-items-center bg-obsidian/60 text-ivory transition-colors duration-200 hover:bg-obsidian ${className}`}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{play ? <path d="M4 3h2.5v10H4zM9.5 3H12v10H9.5z" /> : <path d="M4.5 2.5v11l9-5.5z" />}</svg>
    </button>
  );
}

/**
 * A silent film over its own still picture. The picture comes first and is all that loads until the film is nearly
 * in view; out of view, the film stops. If a phone refuses to play it, the picture simply stays.
 * With `button={null}`, place a FilmButton where words do not cover it: every film needs one within reach.
 */
export function Film({ name, still, alt, sizes, className = "", fit = "", button = "right-4 bottom-4" }: {
  name: "journey" | "wheel" | "coast" | "cabin" | "welcome" | "umbrella";
  still: StaticImageData; alt: string; sizes: string; className?: string; fit?: string; button?: string | null;
}) {
  const play = useMoving();
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [showing, setShowing] = useState(false);

  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => { setNear(!!entry?.isIntersecting); if (entry?.isIntersecting) setSeen(true); }, { rootMargin: "30% 0px" });
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const load = seen && (play || showing);
  useEffect(() => {
    const film = video.current;
    if (!film) return;
    film.muted = true;
    if (play && near) film.play().catch(() => { /* refused, for example in low power mode */ });
    else film.pause();
  }, [play, near, load]);

  return (
    <div ref={box} className={`relative overflow-hidden ${className}`}>
      <Image src={still} alt={alt} sizes={sizes} className={`h-full w-full object-cover ${fit}`} />
      {load && (
        <video ref={video} muted loop playsInline disablePictureInPicture preload="auto" aria-hidden="true" tabIndex={-1} onPlaying={() => setShowing(true)}
          src={`${folder}/${name}.mp4`} className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${showing ? "opacity-100" : "opacity-0"} ${fit}`} />
      )}
      {button !== null && <FilmButton className={`absolute z-10 ${button}`} />}
    </div>
  );
}
