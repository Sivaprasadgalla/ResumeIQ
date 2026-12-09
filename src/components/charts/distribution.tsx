"use client";
import { motion } from "motion/react";
import { useQuietMotion } from "@/components/ui/motion";
import { duration, ease } from "@/lib/motion";
import { PieChart, Pie } from "recharts";
type Slice = { name: string; value: number; fill: string };
export function Distribution({ data }: { data: Slice[] }) {
  const reduced = useQuietMotion();
  const total = data.reduce((n, s) => n + s.value, 0);
  return (
    <div className="distribution">
      <div className="donut" aria-hidden="true">
        <motion.div
          className="donut-sweep"
          initial={reduced ? false : { "--sweep": "0deg" }}
          whileInView={{ "--sweep": "360deg" }}
          viewport={{ once: true }}
          transition={{ ease, duration: reduced ? 0 : duration.donut }}
        >
          <PieChart accessibilityLayer={false} width={144} height={144}>
            <Pie
              rootTabIndex={-1}
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={48}
              outerRadius={69}
              stroke="var(--surface)"
              strokeWidth={3}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            />
          </PieChart>
        </motion.div>
        <div className="donut-label">
          <strong>{total}</strong>
          <span>skills</span>
        </div>
      </div>
      <ul className="legend" aria-label={total + " required skills"}>
        {data.map((d) => (
          <li key={d.name}>
            <span className="legend-dot" style={{ background: d.fill }} />
            {d.name}
            <b>{d.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
