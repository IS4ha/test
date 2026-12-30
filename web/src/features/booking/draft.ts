"use client";

import { useSyncExternalStore } from "react";
import { type Draft, type Field, emptyDraft, fields } from "./schema";

/**
 * The unfinished request, kept in this browser tab only.
 * It is never put in a web address, because addresses are personal.
 */
const KEY = "journey-draft";
const listeners = new Set<() => void>();
let current: Draft | null = null;

function read(): Draft {
  if (current) return current;
  let saved: Partial<Draft> = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    // Storage can be blocked. The form still works for this visit.
  }
  current = { ...emptyDraft };
  for (const f of fields) if (typeof saved[f] === "string") current[f] = saved[f];
  return current;
}

export function setDraft(field: Field, value: string) {
  current = { ...read(), [field]: value };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(current));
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
