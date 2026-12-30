"use client";

import { LazyMotion, domAnimation, m, MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/** One quiet entrance as a section comes into view. Movement is skipped when reduced motion is on. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <m.div data-reveal className={className} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}>
          {children}
        </m.div>
      </LazyMotion>
    </MotionConfig>
  );
}
