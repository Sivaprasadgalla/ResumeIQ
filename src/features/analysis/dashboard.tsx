import {
  Reveal,
  Counter,
  ProgressFill,
  TabIndicator,
  SampleHeading,
} from "@/components/ui/motion";
import { duration, revealDelay } from "@/lib/motion";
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
  suffix,
  hint,
  Icon,
  index,
}: {
  label: string;
  value: number;
  suffix?: string;
  hint: string;
  Icon: LucideIcon;
  index: number;
}) {
  return (
    <Reveal
      kind="stat"
      delay={revealDelay.stats + (index - 1) * duration.statStagger}
      className={"card stat stat-" + index}
    >
      <div className="stat-top">
        <h3>{label}</h3>
        <Icon size={19} />
      </div>
      <strong>
        <Counter value={value} suffix={suffix} />
      </strong>
      <p>{hint}</p>
    </Reveal>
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
      <Reveal className="snapshot" kind="banner" delay={revealDelay.banner}>
        <Contours />
        <SampleHeading sampleId={sample.id}>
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
        </SampleHeading>
      </Reveal>
      <div className="stats">
        <Stat
          label="Match score"
          value={matchScore(sample)}
          suffix="%"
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
        <Reveal className="card chart-card" delay={revealDelay.charts}>
          <div className="card-title">
            <h2>Compatibility breakdown</h2>
            <Activity size={18} />
          </div>
          <p className="sub">Match by requirement category</p>
          <div className="bars">
            {categories(sample).map((c) => (
              <div className="bar-row" key={c.name}>
                <span>{c.name}</span>
                <ProgressFill value={c.value} />
                <b>{Math.round(c.value)}%</b>
              </div>
            ))}
          </div>
        </Reveal>
        <Reveal className="card chart-card" delay={revealDelay.charts}>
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
        </Reveal>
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
          Sample dashboard{!empty && <TabIndicator />}
        </Link>
        <Link
          aria-current={empty ? "page" : undefined}
          href="/dashboard?view=guest"
        >
          My workspace{empty && <TabIndicator />}
        </Link>
      </div>
      {empty ? (
        <EmptyState />
      ) : (
        <>
          <Snapshot sample={sample} />
          <Reveal className="card recent" delay={revealDelay.recent}>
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
                {samples.map((s, index) => (
                  <Reveal
                    as="tr"
                    kind="row"
                    key={s.id}
                    delay={index * duration.rowStagger}
                  >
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
                  </Reveal>
                ))}
              </tbody>
            </table>
          </Reveal>
        </>
      )}
    </>
  );
}
