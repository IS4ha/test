"use client";

import { useSyncExternalStore } from "react";
import { type Draft, emptyDraft } from "./schema";

/**
 * The unfinished request, kept in this browser tab only.
 * It is never put in a web address, because addresses are personal.
 * Name, email, phone and notes are not stored at all: a refresh clears them.
 */
const KEY = "journey-draft-2";
const PRIVATE = ["name", "email", "phone", "notes"] as const satisfies readonly (keyof Draft)[];
const listeners = new Set<() => void>();
let current: Draft | null = null;

const sameKind = (a: unknown, b: unknown) =>
  Array.isArray(a) ? Array.isArray(b) && b.every((x) => typeof x === "string") : typeof a === typeof b;

function read(): Draft {
  if (current) return current;
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    // Storage can be blocked. The form still works for this visit.
  }
  const known = Object.entries(emptyDraft).map(([k, empty]) => [k, sameKind(empty, saved[k]) ? saved[k] : empty]);
  current = Object.fromEntries(known) as Draft;
  return current;
}

export function setDraft(change: Partial<Draft>) {
  current = { ...read(), ...change };
  try {
    const keep: Partial<Draft> = { ...current };
    for (const field of PRIVATE) delete keep[field];
    sessionStorage.setItem(KEY, JSON.stringify(keep));
  } catch {
    // See above.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useDraft = () => useSyncExternalStore(subscribe, read, () => emptyDraft);
