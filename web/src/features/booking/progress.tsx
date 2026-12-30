import type { CSSProperties } from "react";
import { Icon } from "@/components/icons";
import { milestones } from "./status";

/** The four milestones on an ivory panel. */
export function Progress({ done, stopped, label }: { done: number; stopped: boolean; label: string }) {
  return (
    <ol className="mt-10" aria-label={label}>
      {milestones.map((m, i) => {
        const isDone = i < done;
        return (
          <li key={m} className="relative flex items-start gap-4 pb-6 last:pb-0">
            {i < milestones.length - 1 && <span aria-hidden style={{ "--i": i } as CSSProperties} className={`absolute top-7 bottom-0 left-[0.8125rem] w-0.5 ${i + 1 < done ? "line-in bg-obsidian" : "bg-obsidian/20"}`} />}
            <span aria-hidden className={`relative inline-flex size-7 shrink-0 items-center justify-center border ${isDone ? "border-obsidian bg-obsidian text-ivory" : "border-obsidian/40"}`}>
              {isDone && <span className="tick-in inline-flex" style={{ "--i": i } as CSSProperties}><Icon name="check" size={16} /></span>}
            </span>
            <span className={isDone ? "font-semibold" : "text-ink-soft"}>{m}{isDone ? "" : stopped ? ", will not happen" : ", still to come"}</span>
          </li>
        );
      })}
    </ol>
  );
}
