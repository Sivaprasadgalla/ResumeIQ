import type { CSSProperties } from "react";
export const ease = [0.22, 1, 0.36, 1] as const;
export const revealDelay = {
  banner: 0.04,
  stats: 0.08,
  charts: 0.12,
  recent: 0.16,
} as const;
export const duration = {
  page: 0.65,
  section: 0.72,
  banner: 0.7,
  stat: 0.6,
  statStagger: 0.11,
  counter: 1.35,
  bar: 1.1,
  donut: 1.2,
  row: 0.5,
  rowStagger: 0.07,
  sidebar: 0.4,
  drawer: 0.45,
  appearance: 0.4,
  tab: 0.35,
  popover: 0.275,
  button: 0.22,
  file: 0.4,
  ring: 1.2,
  skillCard: 0.55,
  evidence: 0.375,
  filter: 0.3,
  review: 0.4,
  copy: 0.275,
} as const;
export const motionStyles = {
  "--ease-out": `cubic-bezier(${ease.join(",")})`,
  ...Object.fromEntries(
    Object.entries(duration).map(([name, seconds]) => [
      `--motion-${name}`,
      `${seconds}s`,
    ]),
  ),
} as CSSProperties;
