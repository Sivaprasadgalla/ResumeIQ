"use client";
import { PieChart, Pie } from "recharts";
type Slice = { name: string; value: number; fill: string };
export function Distribution({ data }: { data: Slice[] }) {
  const total = data.reduce((n, s) => n + s.value, 0);
  return (
    <div className="distribution">
      <div className="donut" aria-hidden="true">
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
