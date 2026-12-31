"use client";

import { LazyMotion, domAnimation, m, MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

const ease = [0.16, 1, 0.3, 1] as const;

/**
 * One quiet entrance as something comes into view. Movement is skipped when reduced motion is on.
 * In a list, give each item its `order` so they follow one another. `settle` is for pictures: they ease back into place.
 */
export function Reveal({ children, className, as = "div", order = 0, settle = false }: {
  children: ReactNode; className?: string; as?: "div" | "li" | "dl" | "figure"; order?: number; settle?: boolean;
}) {
  const Tag = m[as];
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <Tag data-reveal className={className} initial={settle ? { opacity: 0, scale: 1.1 } : { opacity: 0, y: 36 }} whileInView={settle ? { opacity: 1, scale: 1 } : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }} transition={{ duration: settle ? 1.4 : 0.9, delay: order * 0.09, ease }}>
          {children}
        </Tag>
      </LazyMotion>
    </MotionConfig>
  );
}
