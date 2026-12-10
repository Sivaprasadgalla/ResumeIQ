"use client";

import { motion } from "motion/react";
import { Pie, PieChart, Tooltip } from "recharts";
import { useQuietMotion } from "@/components/ui/motion";
import { duration, ease } from "@/lib/motion";

type Slice = { name: string; value: number; fill: string };

function DonutTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ name?: string; value?: number }>;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="tooltip">
      <strong>{item.name}</strong>: {item.value}
    </div>
  );
}

export function Distribution({
  data,
  emptyMessage = "No skill-category requirements evaluated in this analysis.",
}: {
  data: Slice[];
  emptyMessage?: string;
}) {
  const reduced = useQuietMotion();
  const total = data.reduce((n, s) => n + s.value, 0);

  if (total === 0) {
    return (
      <div className="distribution-empty" role="status">
        <div className="donut-empty-ring" aria-hidden="true">
          <strong>0</strong>
          <span>skills</span>
        </div>
        <p className="sub">{emptyMessage}</p>
      </div>
    );
  }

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
            <Tooltip
              wrapperStyle={{ pointerEvents: "none" }}
              content={<DonutTooltip />}
            />
          </PieChart>
        </motion.div>
        <div className="donut-label">
          <strong>{total}</strong>
          <span>skills</span>
        </div>
      </div>
      <ul className="legend" aria-label={total + " evaluated skills"}>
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
