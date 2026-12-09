"use client";
import { AnimatePresence, motion, animate, useInView } from "motion/react";
import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { duration, ease } from "@/lib/motion";
const query = "(prefers-reduced-motion: reduce)";
function subscribe(listener: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
export function useQuietMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
const viewport = { once: true, amount: "some" } as const;
export function Reveal({
  as = "section",
  kind = "section",
  delay = 0,
  className,
  children,
}: {
  as?: "section" | "header" | "tr" | "main" | "div";
  kind?: "page" | "section" | "banner" | "stat" | "row";
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const Tag = motion[as];
  const reduced = useQuietMotion();
  const shown = { opacity: 1, y: 0 };
  return (
    <Tag
      className={className}
      data-reveal={kind}
      initial={reduced ? false : { opacity: 0, y: 20 }}
      animate={reduced ? shown : undefined}
      whileInView={shown}
      viewport={viewport}
      transition={{
        type: "tween",
        ease,
        duration: reduced ? 0 : duration[kind],
        delay: reduced ? 0 : delay,
      }}
    >
      {children}
    </Tag>
  );
}
export function Counter({
  value,
  suffix = "",
}: {
  value: number;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, viewport);
  const reduced = useQuietMotion();
  const current = useRef(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced) {
      current.current = value;
      node.textContent = value + suffix;
      return;
    }
    if (!visible) return;
    node.textContent = Math.round(current.current) + suffix;
    const playback = animate(current.current, value, {
      ease,
      duration: duration.counter,
      onUpdate(v) {
        current.current = v;
        const text = Math.round(v) + suffix;
        if (node.textContent !== text) node.textContent = text;
      },
    });
    return () => playback.stop();
  }, [value, suffix, visible, reduced]);
  return (
    <>
      <span className="sr-only">
        {value}
        {suffix}
      </span>
      <span ref={ref} aria-hidden="true">
        {value + suffix}
      </span>
    </>
  );
}
export function ProgressFill({ value }: { value: number }) {
  const reduced = useQuietMotion();
  const track = useRef<HTMLDivElement>(null);
  const visible = useInView(track, viewport);
  return (
    <div className="bar-track" ref={track}>
      <motion.i
        data-progress=""
        style={{ width: value + "%", originX: 0 }}
        initial={reduced ? false : { scaleX: 0 }}
        animate={{ scaleX: reduced || visible ? 1 : 0 }}
        transition={{ ease, duration: reduced ? 0 : duration.bar }}
      />
    </div>
  );
}
export function TabIndicator() {
  const reduced = useQuietMotion();
  return (
    <motion.span
      aria-hidden="true"
      className="tab-indicator"
      layoutId="dashboard-view-indicator"
      transition={{ type: "tween", duration: reduced ? 0 : duration.tab, ease }}
    />
  );
}

export function SampleHeading({
  sampleId,
  children,
}: {
  sampleId: string;
  children: ReactNode;
}) {
  const reduced = useQuietMotion();
  return (
    <AnimatePresence initial={false}>
      <motion.div
        className="snapshot-content"
        key={sampleId}
        initial={{ opacity: 0, y: reduced ? 0 : 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : duration.section, ease }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
