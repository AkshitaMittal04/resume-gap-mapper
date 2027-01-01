import { useState, useEffect } from "react";
import { analyze, score, roadmap } from "./engine";
import {
  demand,
  day,
  type Application,
  type Activity,
  type Opening,
} from "./career";
import { planHours, projected } from "./insights";
import type { Report } from "./main";

type Post = Pick<Opening, "title" | "skills" | "location" | "company">;
type Snapshot = { day: string; posts: Post[] };
function useDays() {
  const [days, set] = useState<Snapshot[]>(),
    [error, fail] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/history", { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => set(d.days))
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, []);
  return { days, error };
}
export function History() {
  const { days, error } = useDays();
  const [windowDays, range] = useState(7),
    [org, choose] = useState(""),
    [city, locate] = useState(""),
    [skill, pick] = useState("");
  if (!days?.length)
    return (
      <p className="hub-context">
        {error
          ? "History unavailable. Live searches still work."
          : days
            ? "Daily history starts after the first collection."
            : "Loading daily history…"}
      </p>
    );
  const latest = days[0].day;
  const points = days
    .filter(
      (d) => Date.parse(latest) - Date.parse(d.day) <= windowDays * 86400000,
    )
    .reverse()
    .map((d) => ({
      ...d,
      posts: d.posts.filter(
        (j) =>
          (!org || j.company === org) &&
          j.location.toLowerCase().includes(city.trim().toLowerCase()),
      ),
    }));
  const all = days.flatMap((d) => d.posts);
  const names = [...new Set(all.flatMap((j) => j.skills))].sort();
  const focus = skill || demand(days[0].posts)[0]?.skill || names[0];
  const series = points.map((d) => ({
    date: d.day,
    total: d.posts.length,
    n: d.posts.filter((j) => j.skills.includes(focus)).length,
  }));
  const first = series[0],
    last = series[series.length - 1];
  const delta =
    first.total && last.total && series.length > 1
      ? 100 * (last.n / last.total - first.n / first.total)
      : null;
  return (
    <section>
      <div className="row">
        <h2>Daily engineering snapshot</h2>
        <select
          aria-label="History window"
          value={windowDays}
          onChange={(e) => range(+e.target.value)}
        >
          {[7, 30, 90].map((n) => (
            <option key={n} value={n}>
              Past {n} days
            </option>
          ))}
        </select>
      </div>
      <p>
        Independent of your live search. Up to three recent engineering listings
        per employer each day. Shares reflect the sample, including changes in
        which jobs are open.
      </p>
      <div className="filters">
        <label>
          Skill
          <select value={focus} onChange={(e) => pick(e.target.value)}>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Company
          <select value={org} onChange={(e) => choose(e.target.value)}>
            <option value="">All companies</option>
            {[...new Set(all.map((j) => j.company))].sort().map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Location contains
          <input
            value={city}
            placeholder="e.g. London"
            onChange={(e) => locate(e.target.value)}
          />
        </label>
      </div>
      <h3>
        {focus} ·{" "}
        {last.total ? last.n + " of " + last.total : "No matching jobs"} on{" "}
        {latest}
      </h3>
      <p>
        {series.length} daily observations ·{" "}
        {delta === null
          ? "Change needs two dates with matching jobs."
          : delta.toFixed(1) + " percentage points since " + first.date}
      </p>
      <div className="daily">
        {series.map((x) => (
          <div
            key={x.date}
            title={x.date + " · " + x.n + "/" + x.total}
            style={{
              height: x.total ? 2 + (98 * x.n) / x.total + "%" : "2%",
              background: x.total ? "#087565" : "#bbb",
            }}
          />
        ))}
      </div>
      <details>
        <summary>Inspect daily counts and compare employers</summary>
        {series.map((x) => (
          <p key={x.date}>
            {x.date} · {x.n}/{x.total}
          </p>
        ))}
        {[...new Set(days[0].posts.map((j) => j.company))].sort().map((c) => {
          const a = days[0].posts.filter(
            (j) =>
              j.company === c &&
              j.location.toLowerCase().includes(city.trim().toLowerCase()),
          );
          return (
            <p key={c}>
              {c} · {a.filter((j) => j.skills.includes(focus)).length}/
              {a.length} latest listings
            </p>
          );
        })}
      </details>
    </section>
  );
}
const paths = [
  [
    "Frontend developer",
    "HTML, CSS, JavaScript, React, Git, TypeScript",
    "Playwright, Web accessibility",
  ],
  [
    "Backend developer",
    "Node.js, REST APIs, SQL, Git, Unit testing",
    "Docker, PostgreSQL",
  ],
  [
    "Data analyst",
    "SQL, Excel, Data visualization, Statistics",
    "Python, Tableau",
  ],
  [
    "Machine learning engineer",
    "Python, Machine learning, Statistics, Pandas, SQL",
    "Docker, PyTorch",
  ],
  [
    "Data engineer",
    "Python, SQL, ETL, Data modeling, Git",
    "Airflow, Apache Spark",
  ],
  [
    "Cloud engineer",
    "Linux, Docker, Kubernetes, CI/CD, AWS",
    "Terraform, Python",
  ],
];
export function Paths({ report, resume }: { report: Report; resume: string }) {
  const { days } = useDays();
  const [hours, budget] = useState(16),
    [weekly, pace] = useState(6);
  const known = new Set(
    report.skills.filter((x) => x.matched).map((x) => x.name),
  );
  const counts = demand(days?.[0]?.posts || []);
  const roles = paths
    .map(([title, core, bonus]) => {
      const skills = analyze(
        resume,
        "Required: " + core + "\nPreferred: " + bonus,
      ).map((s) => ({
        ...s,
        matched: report.skills.some((r) => r.name === s.name)
          ? known.has(s.name)
          : s.matched,
        level: report.levels?.[s.name],
      }));
      return { title, skills };
    })
    .sort((a, b) => score(b.skills) - score(a.skills));
  const plan = planHours(roles, hours, report.levels);
  return (
    <section>
      <h2>Career path simulator</h2>
      <p>
        Compare six example skill profiles using{" "}
        {resume
          ? "your resume and report corrections"
          : "only skills in this report"}
        . Estimates use four practice hours per preferred skill and eight per
        required skill, adjusted by assessment results.
      </p>
      <div className="filters">
        <label>
          Study budget · {hours} h
          <input
            type="range"
            min={4}
            max={80}
            step={2}
            value={hours}
            onChange={(e) => budget(+e.target.value)}
          />
        </label>
        <label>
          Weekly pace · {weekly} h
          <input
            type="range"
            min={1}
            max={30}
            value={weekly}
            onChange={(e) => pace(+e.target.value)}
          />
        </label>
      </div>
      <div className="highlight">
        <b>Best combined coverage within {hours} hours</b>
        <p>
          {plan.items
            .map((i) => i.name + " (" + i.hours + " h, " + i.roles + " roles)")
            .join(" · ") || "No additional skills fit this budget."}
        </p>
        <small>
          Shared skills cost time once. Projections assume you master each
          selection. Market counts show mentions across the latest engineering
          sample, independent of these profiles.
        </small>
      </div>
      {roles.map((r) => {
        const steps = roadmap(r.skills, weekly);
        return (
          <div className="path-row" key={r.title}>
            <h3>{r.title}</h3>
            <progress aria-label={r.title} max={100} value={score(r.skills)} />
            <p>
              {score(r.skills)}% now → {projected(r, plan.names)}% projected ·{" "}
              {steps.at(-1)?.end || 0} weeks for all gaps
            </p>
            <details>
              <summary>Practice order and market mentions</summary>
              {steps.length
                ? steps.map((s) => (
                    <p key={s.name}>
                      Week {s.start} · {s.name} · {s.effort} h{" "}
                      {days?.length
                        ? " · " +
                          (counts.find((c) => c.skill === s.name)?.count || 0) +
                          "/" +
                          days[0].posts.length +
                          " listings"
                        : ""}
                    </p>
                  ))
                : "All profile skills covered."}
            </details>
          </div>
        );
      })}
    </section>
  );
}
export function Overview({
  apps,
  log,
  change,
}: {
  apps: Application[];
  log: Activity[];
  change: (i: number) => void;
}) {
  const active = apps.filter((x) => x.stage !== "Closed"),
    next = active
      .filter((x) => x.deadline)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
  return (
    <div className="hub-context row">
      <button onClick={() => change(1)}>
        {active.length} active applications
      </button>
      <span>
        {next
          ? (next.deadline < day() ? "Overdue · " : "Next · ") +
            next.company +
            " · " +
            next.deadline
          : "No upcoming deadlines"}
      </span>
      <button onClick={() => change(2)}>{log.length} study activities</button>
    </div>
  );
}
