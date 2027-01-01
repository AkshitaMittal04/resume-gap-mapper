import { Feedback } from "./Feedback";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  History,
  CircleUserRound,
  CircleHelp,
  ArrowLeft,
  Download,
  LayoutDashboard,
  Printer,
  Check,
  Trash2,
  ArrowRight,
  Map,
  Bookmark,
  ExternalLink,
  X,
  ChartNoAxesColumn,
} from "lucide-react";
import { Input, sample } from "./Input";
import { Signals } from "./Evidence";
import { Compare } from "./Compare";
import { Practice, type Levels } from "./Practice.tsx";
import { Cloud } from "./Cloud";
import { roleFrom, type Role } from "./insights";
import "./workspace.css";
import { evidenceKind, analyze, score, type Skill } from "./engine";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./style.css";

import { Hub, type Sample } from "./Hub";
import { useCareer } from "./useCareer";
import { day } from "./career";
import "./hub.css";
type Step = {
  name: string;
  start: number;
  end: number;
  effort: number;
  project: string;
  question?: string;
  guide?: boolean;
  resource: string;
};
export type Report = {
  roles?: Role[];
  levels?: Levels;
  id: string;
  title: string;
  skills: Skill[];
  hours: number;
  done: string[];
  steps: Step[];
};
const initial: Report = {
  id: "",
  title: "",
  skills: [],
  hours: 6,
  done: [],
  steps: [],
};
const key = "rgm-reports-v1";
function read(): Report[] {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}
function App() {
  const [demo] = useState(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("demo") !== "1" || params.has("dashboard") || location.hash)
      return null;
    return {
      ...initial,
      id: crypto.randomUUID(),
      title: sample[1].split("\n")[0],
      skills: analyze(sample[0], sample[1]),
      roles: [
        roleFrom(
          sample[0],
          "Sample · UI Engineer\nRequired: React, TypeScript, CSS, Playwright\nPreferred: Figma",
        ),
        roleFrom(
          sample[0],
          "Sample · Full Stack Developer\nRequired: TypeScript, React, Node.js, SQL\nPreferred: Docker, CI/CD",
        ),
      ],
    };
  });
  const interviewDemo =
    !!demo && new URLSearchParams(location.search).get("hub") === "interview";
  const pathsDemo =
    !!demo && new URLSearchParams(location.search).get("hub") === "paths";
  const [cv, setCv] = useState(demo ? sample[0] : ""),
    [jd, setJd] = useState(demo ? sample[1] : ""),
    [page, show] = useState(
      location.search.includes("dashboard=1")
        ? "saved"
        : interviewDemo || pathsDemo
          ? "hub"
          : demo
            ? "report"
            : new URLSearchParams(location.search).get("hub") === "market"
              ? "hub"
              : "input",
    ),
    [activeId, activate] = useState(demo?.id ?? ""),
    [history, list] = useState(read);
  const [r, set] = useState<Report>(demo ?? initial),
    [message, notify] = useState(""),
    [extra, type] = useState(""),
    [filter, choose] = useState("All"),
    [busy, wait] = useState(false);
  const { apps, activity, sync } = useCareer();
  const [tab, chooseTab] = useState(pathsDemo ? 6 : interviewDemo ? 4 : 0),
    [market, setMarket] = useState<Sample>(),
    [downloading, download] = useState(false);
  function record(kind: string, skill: string, summary?: string) {
    const date = day();
    if (summary)
      return activity.save([
        { kind, skill, date, summary },
        ...activity.items.filter(
          (a) => !(a.kind === kind && a.skill === skill && a.date === date),
        ),
      ]);
    if (
      !activity.items.some(
        (x) => x.kind === kind && x.skill === skill && x.date === date,
      )
    )
      activity.save([{ kind, skill, date }, ...activity.items]);
  }
  function openHub(index: number) {
    chooseTab(index);
    go("hub");
  }
  const help = useRef<HTMLDialogElement>(null);
  const { skills, hours, steps, done } = r;
  const gaps = skills.filter((x) => !x.matched);
  const saved = history.some((x) => x.id === r.id);
  function persist(next: Report[]) {
    try {
      localStorage.setItem(
        key,
        JSON.stringify(
          next.map((x) => ({
            ...x,
            skills: x.skills.map((y) => ({ ...y, evidence: "", request: "" })),
          })),
        ),
      );
      list(next);
      return true;
    } catch {
      notify(
        "Browser storage is unavailable or full. Print a copy to keep your work.",
      );
      return false;
    }
  }
  function update(changes: Partial<Report>, save = saved) {
    const next = { ...r, ...changes };
    set(next);
    if (save) persist([next, ...history.filter((x) => x.id !== r.id)]);
  }
  function go(p: string) {
    show(p);
    notify("");
    choose("All");
    type("");
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    document.title =
      "Resume Gap Mapper · " +
      ({
        input: "Analyze",
        hub: "Career hub",
        report: "Skill report",
        plan: "Roadmap",
        saved: "Saved reports",
        compare: "Role comparison",
        practice: "Practice",
        signals: "Evidence review",
      }[page] || "Analyze");
  }, [page]);
  async function plan(budget = hours) {
    if (!skills.length) return;
    wait(true);
    notify("");
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hours: budget,
          skills: skills.map(({ name, matched, weight }) => ({
            name,
            matched,
            weight,
            level: r.levels?.[name],
          })),
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      update({ hours: budget, steps: data.steps });
      go("plan");
    } catch {
      notify(
        "Could not load the roadmap. Check your connection and try again.",
      );
    } finally {
      wait(false);
    }
  }
  function edit(next: Skill[]) {
    update({
      skills: next,
      steps: [],
      done: done.filter((n) => next.some((x) => !x.matched && x.name === n)),
    });
  }
  return (
    <>
      <header>
        <nav>
          <button className="brand" onClick={() => go("input")}>
            <img src="./mark.svg" alt="" />
            Resume Gap Mapper
          </button>
          <button
            title="Career hub"
            aria-label="Career hub"
            onClick={() => openHub(0)}
          >
            <LayoutDashboard /> Career hub
          </button>
          <button
            aria-label="Saved reports"
            title="Saved reports"
            onClick={() => go("saved")}
          >
            <History /> Saved reports
          </button>
          <button
            aria-label="How it works"
            title="How it works"
            onClick={() => help.current?.showModal()}
          >
            <CircleHelp /> How it works
          </button>
          <button
            aria-label="Account"
            title="Account"
            className="link"
            onClick={() => {
              go("saved");
              requestAnimationFrame(() =>
                document.getElementById("account")?.scrollIntoView(),
              );
            }}
          >
            <CircleUserRound /> Account
          </button>
        </nav>
      </header>
      <main>
        {page === "hub" ? (
          <Hub
            resume={activeId === r.id ? cv : ""}
            key={sync.owner || "guest"}
            sync={sync}
            report={r}
            tab={tab}
            change={openHub}
            back={go}
            apps={apps}
            activity={activity}
            record={record}
            sample={market}
            setSample={setMarket}
            useJob={(j) => {
              if (
                jd &&
                !confirm("Replace the job description in the analyzer?")
              )
                return;
              setJd(
                (j.title + " · " + j.company + "\n" + j.description).slice(
                  0,
                  50000,
                ),
              );
              go("input");
              requestAnimationFrame(() =>
                document.getElementById("analyzer")?.scrollIntoView(),
              );
            }}
          />
        ) : page === "input" ? (
          <Input
            openMarket={() => openHub(0)}
            {...{ cv, jd, setCv, setJd }}
            run={() => {
              const id = crypto.randomUUID();
              activate(id);
              set({
                ...initial,
                id,
                title: jd.trim().split("\n")[0].slice(0, 55),
                skills: analyze(cv, jd),
              });
              go("report");
            }}
          />
        ) : page === "saved" ? (
          <>
            <button onClick={() => go("input")}>
              <ArrowLeft /> Analyzer
            </button>
            <h1>Saved reports</h1>
            <div className="stats">
              <div>
                <strong>{history.length}</strong>Local reports
              </div>
              <div>
                <strong>
                  {history.length
                    ? Math.round(
                        history.reduce((n, x) => n + score(x.skills), 0) /
                          history.length,
                      ) + "%"
                    : "—"}
                </strong>
                Mean coverage
              </div>
              <div>
                <strong>
                  {history.reduce((n, x) => n + x.done.length, 0)}
                </strong>
                Completed milestones
              </div>
            </div>
            <Cloud
              current={r}
              open={(x) => {
                activate("");
                set(x);
                go("report");
              }}
            />
            <h2>On this device</h2>
            <p>
              Saved in this browser only. Original documents and evidence
              excerpts are excluded.
            </p>
            {!history.length && (
              <section>
                <h2>No saved reports yet</h2>
                <p>Analyze a resume, then choose Save report.</p>
                <button className="primary" onClick={() => go("input")}>
                  Start analysis <ArrowRight />
                </button>
              </section>
            )}
            {history.map((x) => (
              <section key={x.id} className="row">
                <button
                  className="title"
                  onClick={() => {
                    set(x);
                    activate("");
                    go("report");
                  }}
                >
                  {x.title || "Untitled role"}
                </button>
                <b>{score(x.skills)}%</b>
                <button
                  aria-label={"Delete " + x.title}
                  onClick={() => {
                    if (confirm("Delete this saved report and its progress?"))
                      persist(history.filter((y) => x.id !== y.id));
                  }}
                >
                  <Trash2 />
                </button>
              </section>
            ))}
          </>
        ) : (
          <>
            <div className="row controls">
              <button onClick={() => go("input")}>
                <ArrowLeft /> Analyzer
              </button>
              <button
                disabled={downloading}
                onClick={async () => {
                  download(true);
                  notify("");
                  try {
                    const { downloadReport } = await import("./download");
                    await downloadReport(r);
                  } catch {
                    notify(
                      "Could not download the report. Use Print / PDF instead.",
                    );
                  } finally {
                    download(false);
                  }
                }}
              >
                <Download />
                {downloading ? "Preparing…" : "Download PDF"}
              </button>
              <button onClick={() => print()}>
                <Printer /> Print / PDF
              </button>
              <button onClick={() => go("saved")}>Cloud sync</button>
              <button
                className="link"
                disabled={saved}
                onClick={() => update({}, true)}
              >
                {saved ? <Check /> : <Bookmark />}
                {saved ? "Saved locally" : "Save report"}
              </button>
            </div>
            <input
              className="role"
              aria-label="Report name"
              maxLength={80}
              value={r.title}
              placeholder="Name this report"
              onChange={(e) => update({ title: e.target.value })}
            />
            <div className="tabs">
              <button
                className={page === "report" ? "selected" : ""}
                onClick={() => go("report")}
              >
                <ChartNoAxesColumn /> Skill report
              </button>
              <button
                className={page === "signals" ? "selected" : ""}
                onClick={() => go("signals")}
              >
                Evidence lab
              </button>
              <button
                className={page === "compare" ? "selected" : ""}
                onClick={() => go("compare")}
              >
                Compare roles
              </button>
              <button
                className={page === "practice" ? "selected" : ""}
                onClick={() => go("practice")}
              >
                Skill tree & practice
              </button>
              <button
                className={page === "plan" ? "selected" : ""}
                disabled={!skills.length || busy}
                onClick={() => (steps.length ? go("plan") : plan())}
              >
                <Map /> Learning roadmap
              </button>
            </div>
            <div className="hub-shortcuts">
              <span>Career hub</span>
              {[
                "GitHub projects",
                "Mock interview",
                "Resume versions",
                "Career paths",
                "Market trends",
              ].map((name, i) => (
                <button key={name} onClick={() => openHub(i === 4 ? 0 : i + 3)}>
                  {name}
                </button>
              ))}
            </div>
            {page === "signals" ? (
              <Signals
                cv={activeId === r.id ? cv : ""}
                skills={skills}
                confirm={(name, source) =>
                  edit(
                    skills.map((s) =>
                      s.name === name
                        ? { ...s, matched: true, evidence: source }
                        : s,
                    ),
                  )
                }
              />
            ) : page === "compare" ? (
              <Compare
                levels={r.levels}
                title={r.title}
                skills={skills}
                cv={activeId === r.id ? cv : ""}
                roles={r.roles || []}
                save={(roles) => update({ roles })}
              />
            ) : page === "practice" ? (
              <Practice
                skills={skills}
                levels={r.levels || {}}
                onLevel={(name, value) => {
                  record("Assessment", name);
                  update({ levels: { ...r.levels, [name]: value }, steps: [] });
                }}
              />
            ) : page === "report" ? (
              <>
                {demo?.id === r.id && (
                  <div className="demo-strip">
                    <div>
                      <strong>Sample report · Frontend Engineer</strong>
                      <p>
                        Explore the gaps, then build a roadmap or compare roles.
                        Changes stay in this tab unless you save.
                      </p>
                    </div>
                    <a href="/">
                      Analyze my resume <ArrowRight />
                    </a>
                  </div>
                )}
                {demo?.id === r.id && (
                  <details className="explain">
                    <summary>60-second tour · no model download needed</summary>
                    <p>
                      1. Expand the score explanation below and inspect an
                      excerpt.
                    </p>
                    <p>
                      2. Open Career paths and increase your study budget to
                      compare outcomes.
                    </p>
                    <p>
                      3. Try a lightweight mock interview or a coding exercise.
                    </p>
                    <a href="/?demo=1&hub=paths">Compare career paths →</a>
                  </details>
                )}
                <section className="summary">
                  <strong>{skills.length ? score(skills) + "%" : "—"}</strong>
                  <div>
                    <h2>Weighted skill coverage</h2>
                    <p>
                      {skills.length
                        ? skills.length -
                          gaps.length +
                          " matched · " +
                          gaps.length +
                          " missing · " +
                          gaps.filter((x) => x.weight === 2).length +
                          (gaps.filter((x) => x.weight === 2).length === 1
                            ? " required gap"
                            : " required gaps")
                        : "No skills detected. Add requirements below."}
                    </p>
                  </div>
                  <button
                    disabled={!skills.length || busy}
                    className="primary"
                    onClick={() => plan()}
                  >
                    {busy ? "Planning…" : "Build roadmap"} <ArrowRight />
                  </button>
                </section>
                {skills.length > 0 && (
                  <details className="explain">
                    <summary>
                      How we calculated {score(skills)}% coverage
                    </summary>
                    <p>
                      {skills
                        .filter((x) => x.matched)
                        .reduce((n, x) => n + x.weight, 0)}{" "}
                      of {skills.reduce((n, x) => n + x.weight, 0)} points.
                      Required items earn 2 points, preferred items 1.
                      Alternatives count once. Years require an explicit
                      duration in the same passage.
                    </p>
                    <p>
                      Evidence labels describe the wording. A mention alone does
                      not establish proficiency. Check the excerpts below and
                      correct any matches.
                    </p>
                    {skills.map((x) => (
                      <p key={x.name}>
                        <b>{x.options?.join(" or ") || x.name}</b> ·{" "}
                        {x.matched ? x.weight : 0}/{x.weight} ·{" "}
                        {evidenceKind(x.evidence)}
                        {x.years ? " · " + x.years + " years requested" : ""}
                      </p>
                    ))}
                  </details>
                )}
                {skills.length > 0 && (
                  <section className="breakdown">
                    <h2>Coverage by skill area</h2>
                    {Array.from(new Set(skills.map((s) => s.track))).map(
                      (track) => {
                        const items = skills.filter((s) => s.track === track);
                        const matches = items.filter((s) => s.matched).length;
                        return (
                          <div key={track} className="track">
                            <b>{track}</b>
                            <progress
                              aria-label={track}
                              value={matches}
                              max={items.length}
                            />
                            <span>
                              {matches} / {items.length}
                            </span>
                          </div>
                        );
                      },
                    )}
                    <small>
                      Each bar counts matched skills. The overall score also
                      considers importance.
                    </small>
                  </section>
                )}
                <p>
                  Required skills count twice. Review the evidence and adjust
                  any incorrect matches. This score measures keyword coverage,
                  not hiring odds.
                </p>
                <section>
                  <div className="row">
                    <h2>Skill evidence</h2>
                    <Feedback compact page={page} />
                    <select
                      aria-label="Filter skills"
                      value={filter}
                      onChange={(e) => choose(e.target.value)}
                    >
                      {["All", "Missing", "Matched"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </div>
                  {skills.map((s, i) =>
                    filter === "All" ||
                    (s.matched ? "Matched" : "Missing") === filter ? (
                      <div className="skill" key={s.name}>
                        <details>
                          <summary>{s.options?.join(" or ") || s.name}</summary>
                          <p>
                            {evidenceKind(s.evidence)}
                            {s.years
                              ? " · " + s.years + " years requested"
                              : ""}
                          </p>
                          {s.options && (
                            <p>
                              One alternative is enough. The plan uses {s.name}.
                            </p>
                          )}
                          <p>Job · {s.request || "Excerpt unavailable"}</p>
                          <p>Resume · {s.evidence || "No excerpt available"}</p>
                        </details>
                        <select
                          aria-label={s.name + " importance"}
                          value={s.weight}
                          disabled={busy}
                          onChange={(e) =>
                            edit(
                              skills.map((x, j) =>
                                i === j ? { ...s, weight: +e.target.value } : x,
                              ),
                            )
                          }
                        >
                          <option value={2}>Required</option>
                          <option value={1}>Preferred</option>
                        </select>
                        <button
                          className={s.matched ? "yes" : "no"}
                          disabled={busy}
                          onClick={() =>
                            edit(
                              skills.map((x, j) =>
                                i === j ? { ...s, matched: !s.matched } : x,
                              ),
                            )
                          }
                        >
                          {s.matched ? "Matched" : "Missing"}
                        </button>
                        <button
                          disabled={busy}
                          aria-label={"Remove " + s.name}
                          onClick={() => edit(skills.filter((x) => x !== s))}
                        >
                          <X />
                        </button>
                      </div>
                    ) : null,
                  )}
                  <form
                    className="row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const name = extra.trim();
                      if (
                        !name ||
                        skills.some(
                          (s) => s.name.toLowerCase() === name.toLowerCase(),
                        )
                      )
                        return;
                      edit([
                        ...skills,
                        {
                          name,
                          matched: false,
                          weight: 2,
                          request: "Added manually",
                          evidence: "",
                          aliases: [],
                          track: "Custom",
                          project: "",
                        },
                      ]);
                      choose("All");
                      type("");
                    }}
                  >
                    <input
                      aria-label="Additional skill"
                      value={extra}
                      onChange={(e) => type(e.target.value)}
                      placeholder="Add a missing requirement"
                      maxLength={60}
                    />
                    <button disabled={busy || skills.length >= 250}>
                      + Add skill
                    </button>
                  </form>
                </section>
              </>
            ) : (
              <>
                <section>
                  <div className="row">
                    <h2>
                      {steps.length
                        ? steps.at(-1)?.end + " week plan"
                        : "All listed skills matched"}
                    </h2>
                    <select
                      disabled={busy}
                      aria-label="Hours per week"
                      value={hours}
                      onChange={(e) => {
                        plan(+e.target.value);
                      }}
                    >
                      {[2, 4, 6, 8, 10, 12, 16, 20].map((n) => (
                        <option key={n} value={n}>
                          {n} h / week
                        </option>
                      ))}
                    </select>
                  </div>
                  {steps.length ? (
                    <>
                      <p>
                        {done.length} of {steps.length} milestones complete ·{" "}
                        {steps.reduce((a, x) => a + x.effort, 0)} hours of
                        practice
                      </p>
                      <progress value={done.length} max={steps.length} />
                      <small>
                        Adjust your weekly hours to recalculate the timeline.
                      </small>
                    </>
                  ) : (
                    <p>
                      Prepare an example of your work for each skill before your
                      interview.
                    </p>
                  )}
                </section>
                {steps.map((s, i) => (
                  <section key={s.name}>
                    <small>
                      WEEK {s.start}
                      {s.end !== s.start ? "–" + s.end : ""} · {s.effort} HOURS
                    </small>
                    <h2>
                      {i + 1}. {s.name}
                    </h2>
                    <p>
                      Study {s.name} fundamentals for {s.effort / 4} h, then use{" "}
                      {s.name} for this assignment.
                    </p>
                    <p>{s.project}</p>
                    {s.question && (
                      <div className="interview">
                        <b>Interview practice</b>
                        <p>{s.question}</p>
                      </div>
                    )}
                    <div className="row">
                      <a href={s.resource} target="_blank" rel="noreferrer">
                        <BookOpen /> {s.guide ? "Study guide" : "Find courses"}{" "}
                        <ExternalLink />
                      </a>
                      <label>
                        <input
                          type="checkbox"
                          checked={done.includes(s.name)}
                          onChange={() => {
                            if (!done.includes(s.name))
                              record("Milestone", s.name);
                            update({
                              done: done.includes(s.name)
                                ? done.filter((n) => n !== s.name)
                                : [...done, s.name],
                            });
                          }}
                        />{" "}
                        Completed
                      </label>
                    </div>
                  </section>
                ))}
              </>
            )}
          </>
        )}
        {message && <p role="alert">{message}</p>}
      </main>
      <footer className="site-footer">
        <Feedback page={page} tab={tab} />
        <a href="/privacy.html">Privacy policy</a>
        <a
          href="https://github.com/AkshitaMittal04/resume-gap-mapper"
          target="_blank"
          rel="noopener noreferrer"
        >
          View on GitHub <ExternalLink size={14} />
        </a>
      </footer>
      <dialog ref={help}>
        <div className="row">
          <h2>How it works</h2>
          <button aria-label="Close" onClick={() => help.current?.close()}>
            <X />
          </button>
        </div>
        <h3>1. Compare documents</h3>
        <p>
          Your browser looks for skill names and aliases in the two texts.
          Review the results for context, negation and missed requirements.
        </p>
        <h3>2. Check the score</h3>
        <p>
          Each required skill is worth two points and each preferred skill one.
          Coverage is matched points divided by total points.
        </p>
        <h3>3. Plan your practice</h3>
        <p>
          The planner receives skill names, match status, priority, quiz levels
          and weekly hours. It orders prerequisites first and adjusts practice
          time using your assessment.
        </p>
        <p>
          Save a report to keep progress on this device. Anyone using this
          browser profile can access saved reports. Cloud sync is optional. Open
          Saved reports to sign in and sync a snapshot.
        </p>
      </dialog>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
