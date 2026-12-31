import { JobPicker } from "./JobPicker";
import { planHours } from "./insights";
import { useState } from "react";
import { extract } from "./read";
import { roleFrom, projected, optimize, type Role } from "./insights";
import { type Skill } from "./engine";
export function Compare({
  levels,
  cv,
  skills,
  title,
  roles,
  save,
}: {
  levels?: Record<string, number>;
  cv: string;
  skills: Skill[];
  title: string;
  roles: Role[];
  save: (roles: Role[]) => void;
}) {
  const [input, type] = useState(""),
    [error, warn] = useState(""),
    [budget, limit] = useState(3),
    [picks, select] = useState<string[]>([]);
  const jobs = [{ title, skills }, ...roles];
  const [hours, setHours] = useState(12);
  const [browse, setBrowse] = useState(false);
  const [issue, setIssue] = useState("");
  const plan = planHours(jobs, hours, levels);
  const [reading, setReading] = useState(false);
  async function importJobs(files: File[]) {
    if (files.length + jobs.length > 20)
      return warn("Use up to 20 roles in total.");
    setReading(true);
    try {
      const batch: Role[] = [];
      for (const file of files) {
        warn("Reading " + file.name);
        const text = await extract(file, warn, new AbortController().signal);
        const role = roleFrom(cv, text.text);
        if (!role.skills.length)
          throw Error("No recognized requirements in " + file.name);
        batch.push(role);
      }
      save([...roles, ...batch]);
      select([]);
      warn("");
    } catch (e) {
      warn(e instanceof Error ? e.message : "Could not read this batch.");
    } finally {
      setReading(false);
    }
  }
  const names = [
    ...new Set(
      jobs.flatMap((j) =>
        j.skills.filter((s) => !s.matched).map((s) => s.name),
      ),
    ),
  ];
  const demand = (n: string) =>
    jobs.filter((r) => r.skills.some((s) => s.name === n && !s.matched)).length;
  return (
    <>
      <section className="hours-box">
        <div className="row">
          <h2>Where should I spend my time?</h2>
          {cv && (
            <button
              className="link"
              disabled={jobs.length >= 20 || reading}
              onClick={() => setBrowse(true)}
            >
              + Find another job
            </button>
          )}
        </div>
        <p>
          Choose how many hours you can study. See which missing skills would
          raise average coverage the most across{" "}
          {jobs.length === 1 ? "this role" : jobs.length + " roles"}.
        </p>
        {browse && (
          <JobPicker
            compare
            replace={false}
            onUse={(text) => {
              setBrowse(false);
              if (!text) return;
              const role = roleFrom(cv, text);
              if (!role.skills.length)
                return setIssue("No skills detected in that posting.");
              if (
                jobs.some(
                  (j) =>
                    j.title.slice(0, 55) === role.title.slice(0, 55) &&
                    j.skills.length === role.skills.length &&
                    j.skills.every(
                      (s, i) =>
                        s.name === role.skills[i].name &&
                        s.weight === role.skills[i].weight,
                    ),
                )
              )
                return setIssue("That role is already in your comparison.");
              save([...roles, role]);
              select([]);
              setIssue("");
            }}
          />
        )}
        {issue && <p role="alert">{issue}</p>}
        <div className="hours-control">
          <label htmlFor="effort">
            Study budget <b>{hours} hours</b>
          </label>
          <input
            type="range"
            min={2}
            max={40}
            step={2}
            id="effort"
            value={hours}
            onChange={(e) => {
              setHours(+e.target.value);
              select([]);
            }}
          />
        </div>
        <div aria-live="polite">
          {plan.items.length ? (
            <>
              <p className="impact">
                <b>+{plan.gain.toFixed(1)} percentage points</b> in projected
                average coverage · {plan.used} hours of practice
              </p>
              {plan.items.map((s) => (
                <div key={s.name} className="study-pick">
                  <strong>{s.name}</strong>
                  <span>
                    Gap in {s.roles}/{jobs.length} roles · Required in{" "}
                    {s.required}
                  </span>
                  <b>{s.hours} h</b>
                </div>
              ))}
            </>
          ) : (
            <p>
              {names.length
                ? "Increase the budget to fit a practice block."
                : "No gaps to prioritize."}
            </p>
          )}
        </div>
        {!!plan.items.length && (
          <button
            className="link"
            onClick={() => {
              select(plan.names);
              document.getElementById("compare-impact")?.scrollIntoView();
            }}
          >
            Show impact on each role ↓
          </button>
        )}
        <details>
          <summary>How the estimate works</summary>
          <p>
            A skill costs 8 hours if required anywhere it’s missing, otherwise
            4. Practice results adjust these estimates. The planner tests
            combinations within your budget and counts each skill once. Each job
            with detected skills has equal influence. Prerequisites and time to
            mastery vary. The estimate assumes you can later demonstrate the
            selected skills.
          </p>
        </details>
      </section>
      <section id="compare-impact">
        <h2>What if you learned…</h2>
        <p>
          Explore the change in weighted coverage without modifying your
          original matches. Select skills below or let the optimizer target 90%
          coverage for each role.
        </p>
        {jobs.map((r, i) => (
          <div className="projection" key={i}>
            <div className="row">
              <b>{r.title || "Current role"}</b>
              <strong>
                {projected(r, [])}% → {projected(r, picks)}%
              </strong>
              {i > 0 && (
                <button
                  onClick={() => {
                    save(roles.filter((_, j) => j !== i - 1));
                    select([]);
                  }}
                >
                  Remove
                </button>
              )}
            </div>
            <progress value={projected(r, picks)} max="100" />
          </div>
        ))}
        <div className="row">
          <label>
            Skills to prioritize{" "}
            <select value={budget} onChange={(e) => limit(+e.target.value)}>
              {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            onClick={() => select(optimize(jobs, budget))}
          >
            Optimize choices
          </button>
          <button onClick={() => select([])}>Clear</button>
        </div>
        <p aria-live="polite">
          {picks.length
            ? "Selected · " + picks.join(" → ")
            : "Each count shows how many roles have that gap."}
        </p>
        <div className="chips">
          {names
            .sort((a, b) => demand(b) - demand(a))
            .map((n) => (
              <button
                key={n}
                aria-pressed={picks.includes(n)}
                onClick={() =>
                  select(
                    picks.includes(n)
                      ? picks.filter((x) => x !== n)
                      : [...picks, n],
                  )
                }
              >
                {n} · {demand(n)}/{jobs.length}
              </button>
            ))}
        </div>
        {!names.length && <p>All identified skills are covered.</p>}
      </section>
      <section>
        <h2>Compare up to 20 roles</h2>
        {cv ? (
          <>
            <p>
              Paste one or more job descriptions. Put each job title on the
              first line and separate roles with a line containing three dashes
              (---).
            </p>
            <textarea
              className="compact"
              aria-label="Additional job descriptions"
              value={input}
              maxLength={100000}
              onChange={(e) => type(e.target.value)}
              placeholder={
                "Backend developer\nPython, Docker, SQL\n---\nPlatform engineer\nDocker, Kubernetes, Git"
              }
            />
            <label>
              Or select job files{" "}
              <input
                type="file"
                multiple
                accept=".pdf,.docx,.txt"
                disabled={reading}
                onChange={(e) => {
                  const list = Array.from(e.target.files || []);
                  e.target.value = "";
                  if (list.length) void importJobs(list);
                }}
              />
            </label>
            <button
              className="link"
              disabled={reading}
              onClick={() => {
                const rows = input
                  .split(/^---[ \t]*\r?$/m)
                  .map((x) => x.trim())
                  .filter(Boolean);
                if (rows.length + jobs.length > 20)
                  return warn("Use up to 20 roles in total.");
                const parsed = rows.map((row) => roleFrom(cv, row));
                if (!parsed.length || parsed.some((x) => !x.skills.length))
                  return warn(
                    "Include at least one recognizable skill in each posting.",
                  );
                save([...roles, ...parsed]);
                type("");
                warn("");
                select([]);
              }}
            >
              + Add to comparison
            </button>
            <p role="status">{error}</p>
          </>
        ) : (
          <p>
            Start a new analysis with your resume to add more roles. Existing
            projections are still available.
          </p>
        )}
      </section>
    </>
  );
}
