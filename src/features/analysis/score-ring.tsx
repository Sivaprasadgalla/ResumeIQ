"use client";

import { motion } from "motion/react";
import { Counter, useQuietMotion } from "@/components/ui/motion";
import { duration, ease } from "@/lib/motion";

const RADIUS = 38;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ScoreRing({ value }: { value: number }) {
  const reduced = useQuietMotion();
  const bounded = Math.min(100, Math.max(0, value));
  const targetOffset = CIRCUMFERENCE * (1 - bounded / 100);

  return (
    <div
      className="score-ring"
      aria-label={`Compatibility estimate ${bounded} percent`}
    >
      <svg
        width="92"
        height="92"
        viewBox="0 0 92 92"
        aria-hidden="true"
        className="score-ring-svg"
      >
        <circle
          cx="46"
          cy="46"
          r={RADIUS}
          fill="none"
          stroke="color-mix(in srgb, var(--hero-text) 18%, transparent)"
          strokeWidth="7"
        />
        <motion.circle
          cx="46"
          cy="46"
          r={RADIUS}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          transform="rotate(-90 46 46)"
          initial={reduced ? false : { strokeDashoffset: CIRCUMFERENCE }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ ease, duration: reduced ? 0 : duration.ring }}
        />
      </svg>
      <div className="score-ring-value">
        <strong>
          <Counter value={bounded} suffix="%" />
        </strong>
      </div>
    </div>
  );
}
