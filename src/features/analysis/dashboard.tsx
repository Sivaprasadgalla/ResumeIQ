import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCheck,
  CircleDashed,
  FlaskConical,
  Layers2,
  Lightbulb,
  Target,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  Badge,
  Card,
  EmptyState,
  NewAnalysis,
  PageHeader,
} from "@/components/ui/primitives";
import { Distribution } from "@/components/charts/distribution";
import {
  categories,
  formatDate,
  matchScore,
  samples,
  type Sample,
} from "./sample-data";
function Stat({
  label,
  value,
  hint,
  Icon,
  index,
}: {
  label: string;
  value: string | number;
  hint: string;
  Icon: LucideIcon;
  index: number;
}) {
  return (
    <Card className={"stat stat-" + index}>
      <div className="stat-top">
        <h3>{label}</h3>
        <Icon size={19} />
      </div>
      <strong>{value}</strong>
      <p>{hint}</p>
    </Card>
  );
}
export function Contours() {
  return (
    <div className="contours" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => (
        <i key={i} style={{ width: 130 + i * 24, height: 74 + i * 17 }} />
      ))}
    </div>
  );
}
function Snapshot({ sample }: { sample: Sample }) {
  return (
    <>
      <section className="snapshot">
        <Contours />
        <div className="snapshot-content">
          <span className="sample-label">
            <FlaskConical size={13} />
            Sample analysis
          </span>
          <h2>{sample.role}</h2>
          <p>
            <span>
              <Building2 size={14} />
              {sample.company}
            </span>
            <span>
              <CalendarDays size={14} />
              {formatDate(sample)}
            </span>
          </p>
        </div>
      </section>
      <div className="stats">
        <Stat
          label="Match score"
          value={matchScore(sample) + "%"}
          hint="Weighted compatibility"
          Icon={Target}
          index={1}
        />
        <Stat
          label="Matched skills"
          value={sample.matched}
          hint="Fully evidenced skills"
          Icon={CheckCheck}
          index={2}
        />
        <Stat
          label="Missing skills"
          value={sample.missing}
          hint="Skills without evidence"
          Icon={CircleDashed}
          index={3}
        />
        <Stat
          label="Suggestions"
          value={sample.suggestions.length}
          hint="Suggested improvements"
          Icon={Lightbulb}
          index={4}
        />
      </div>
      <div className="chart-grid">
        <Card className="chart-card">
          <div className="card-title">
            <h2>Compatibility breakdown</h2>
            <Activity size={18} />
          </div>
          <p className="sub">Match by requirement category</p>
          <div className="bars">
            {categories(sample).map((c) => (
              <div className="bar-row" key={c.name}>
                <span>{c.name}</span>
                <div className="bar-track">
                  <i style={{ width: c.value + "%" }} />
                </div>
                <b>{Math.round(c.value)}%</b>
              </div>
            ))}
          </div>
        </Card>
        <Card className="chart-card">
          <div className="card-title">
            <h2>Skill distribution</h2>
            <Layers2 size={18} />
          </div>
          <p className="sub">Evidence across required skills</p>
          <Distribution
            data={[
              {
                name: "Matched",
                value: sample.matched,
                fill: "var(--matched)",
              },
              {
                name: "Partial",
                value: sample.partial,
                fill: "var(--partial)",
              },
              {
                name: "Missing",
                value: sample.missing,
                fill: "var(--missing)",
              },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
export function Dashboard({
  empty,
  sample,
}: {
  empty: boolean;
  sample: Sample;
}) {
  return (
    <>
      <PageHeader
        title="Workspace overview"
        description="A closer look at how your résumé fits the role."
      >
        <NewAnalysis />
      </PageHeader>
      <div className="view-tabs" aria-label="Dashboard view">
        <Link
          aria-current={!empty ? "page" : undefined}
          href="/dashboard?view=sample"
        >
          Sample dashboard
        </Link>
        <Link
          aria-current={empty ? "page" : undefined}
          href="/dashboard?view=guest"
        >
          My workspace
        </Link>
      </div>
      {empty ? (
        <EmptyState />
      ) : (
        <>
          <Snapshot sample={sample} />
          <Card className="recent">
            <div className="recent-heading">
              <h2>Recent analyses</h2>
              <Badge>Sample data</Badge>
            </div>
            <table>
              <caption className="sr-only">
                Select a sample role to view its dashboard
              </caption>
              <thead>
                <tr>
                  <th>Role</th>
                  <th className="date-col">Analysis date</th>
                  <th>Match score</th>
                  <th>
                    <span className="sr-only">Open sample</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {samples.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <span
                        className={"company-mark mark-" + s.id}
                        aria-hidden="true"
                      >
                        {s.company[0]}
                      </span>
                      <span className="role-cell">
                        <strong>{s.role}</strong>
                        <small>{s.company}</small>
                      </span>
                    </td>
                    <td className="date-col">{formatDate(s)}</td>
                    <td>
                      <Badge className="score-badge">{matchScore(s)}%</Badge>
                    </td>
                    <td>
                      <Link
                        className="icon-btn"
                        aria-label={"View " + s.role + " sample"}
                        href={"/dashboard?sample=" + s.id}
                      >
                        <ArrowUpRight size={16} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}
