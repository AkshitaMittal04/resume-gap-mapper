import { Challenge } from "./Challenge";
import { suspectClaim } from "./claims";
import { TechnicalReview } from "./TechnicalReview";
import { useState, useEffect, useRef } from "react";
import { compareRevision, feedback, type Activity } from "./career";
import { practice } from "./practice.mjs";
import { extract } from "./read";
import type { Report } from "./main";
import type { Skill } from "./engine";
import { ExternalLink, CheckCircle2 } from "lucide-react";
type RecordActivity = (kind: string, skill: string) => void;
type Repo = {
  full_name: string;
  description: string;
  stargazers_count: number;
};
export function Projects({
  report,
  record,
  log,
}: {
  report: Report;
  record: RecordActivity;
  log: Activity[];
}) {
  const gaps = report.skills
    .filter((s) => !s.matched)
    .sort((a, b) => b.weight - a.weight);
  const [target, pick] = useState(gaps[0]?.name);
  const skill = gaps.find((x) => x.name === target);
  if (!skill)
    return (
      <section>
        <h2>Project ideas</h2>
        <p>
          No missing skills detected. Check the evidence in your skill report or
          add another requirement.
        </p>
      </section>
    );
  return (
    <>
      <section>
        <h2>Build evidence on GitHub</h2>
        <p>
          Select a missing skill to get a project brief, a test to demonstrate
          and a question to prepare for an interview.
        </p>
        <div className="chips">
          {gaps.map((g) => (
            <button
              key={g.name}
              aria-pressed={target === g.name}
              onClick={() => pick(g.name)}
            >
              {g.name}
            </button>
          ))}
        </div>
      </section>
      <Brief
        key={target}
        skill={skill}
        record={record}
        built={log.some((x) => x.kind === "Project" && x.skill === target)}
      />
    </>
  );
}

function Brief({
  skill,
  record,
  built,
}: {
  skill: Skill;
  record: RecordActivity;
  built: boolean;
}) {
  const guide = practice.get(skill.name);
  const [repos, show] = useState<Repo[]>([]),
    [message, note] = useState(""),
    [busy, wait] = useState(false);
  const query = encodeURIComponent(
    '"' +
      skill.name +
      '" in:name,description stars:>50 archived:false fork:false',
  );
  const project =
    guide?.[0] ||
    skill.project ||
    "Build a small working example, document a trade-off and include a reproducible test.";
  const question =
    guide?.[2] ||
    "What made " + skill.name + " a better fit than the alternatives?";
  async function search() {
    wait(true);
    note("");
    try {
      const r = await fetch(
        "https://api.github.com/search/repositories?q=" +
          query +
          "&sort=stars&per_page=3",
        { signal: AbortSignal.timeout(12000) },
      );
      if (!r.ok) throw Error();
      const data = await r.json();
      show(data.items);
      if (!data.items.length) note("No examples found for this skill.");
    } catch {
      note(
        "GitHub search is unavailable or rate limited. Open the search directly instead.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <small>
        {skill.track} · {skill.weight === 2 ? "Required" : "Preferred"}
      </small>
      <h2>{skill.name} portfolio project</h2>
      <p>{project}</p>
      <ol className="deliverables">
        <li>
          Build a working example with <b>{skill.name}</b> and publish setup
          instructions.
        </li>
        <li>
          Include one success case and a failing input. Show how to reproduce
          each result.
        </li>
        <li>
          Put a screenshot, design decision and known limitation in your README.
        </li>
      </ol>
      <div className="highlight">
        <b>Be ready to explain</b>
        <p>{question}</p>
      </div>
      <div className="row">
        <button
          className="primary"
          disabled={built}
          onClick={() => record("Project", skill.name)}
        >
          {built ? "Project completed" : "Mark project built"}
        </button>
        {guide && (
          <a href={guide[1]} target="_blank" rel="noreferrer">
            Study guide <ExternalLink />
          </a>
        )}
      </div>
      <h3>Open-source examples</h3>
      <p>
        Find public projects to study. Search sends the selected skill to GitHub
        and sorts by stars. Review the license before reuse.
      </p>
      <div className="row">
        <button className="link" onClick={search} disabled={busy}>
          {busy ? "Searching…" : "Find GitHub projects"}
        </button>
        <a
          href={"https://github.com/search?type=repositories&q=" + query}
          target="_blank"
          rel="noreferrer"
        >
          Open search <ExternalLink />
        </a>
      </div>
      <p role="status">{message}</p>
      {repos.map((r) => (
        <div className="repo-result" key={r.full_name}>
          <a
            href={"https://github.com/" + r.full_name}
            target="_blank"
            rel="noreferrer"
          >
            {r.full_name} ↗
          </a>
          <small>★ {r.stargazers_count.toLocaleString()}</small>
          <p>{r.description}</p>
        </div>
      ))}
    </section>
  );
}
export function Versions({ report }: { report: Report }) {
  const [text, write] = useState(""),
    [status, note] = useState(""),
    [busy, wait] = useState(false),
    [result, set] = useState<ReturnType<typeof compareRevision>>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function read(file: File) {
    const ctrl = new AbortController();
    active.current = ctrl;
    wait(true);
    set(undefined);
    try {
      const { text } = await extract(file, note, ctrl.signal);
      write(text);
      note("Review the extracted text before comparing.");
    } catch (e) {
      note(e instanceof Error ? e.message : "Could not read the file.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section>
        <h2>Compare resume versions</h2>
        <p>
          Check a revised resume against the same {report.skills.length}{" "}
          requirements and priorities as your current report. The original keeps
          your manual decisions. The revision uses automatic matching.
        </p>
        <label>
          Revised resume · PDF, DOCX or TXT
          <input
            className="revision-file"
            type="file"
            disabled={busy}
            accept=".txt,.docx,.pdf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void read(f);
              e.target.value = "";
            }}
          />
        </label>
        <textarea
          className="compact"
          aria-label="Revised resume text"
          maxLength={50000}
          disabled={busy}
          value={text}
          placeholder="Or paste your revised resume here"
          onChange={(e) => {
            write(e.target.value);
            set(undefined);
            note("");
          }}
        />
        <div className="row">
          <button
            className="primary"
            disabled={busy || !text.trim() || !report.skills.length}
            onClick={() => set(compareRevision(report.skills, text))}
          >
            Compare versions
          </button>
          <button
            disabled={busy}
            onClick={() => {
              write("");
              note("");
              set(undefined);
            }}
          >
            Clear revision
          </button>
        </div>
        <p role="status">{status}</p>
        <small>
          Text stays in this tab and clears when you leave this tool. Your
          original report stays unchanged.
        </small>
      </section>
      {result && (
        <section>
          <h2>Coverage change</h2>
          <div className="stats">
            <div>
              <strong>{result.before}%</strong>Original
            </div>
            <div>
              <strong>{result.after}%</strong>Revised
            </div>
            <div>
              <strong>
                {result.after > result.before ? "+" : ""}
                {result.after - result.before}
              </strong>
              Percentage points
            </div>
          </div>
          <h3>New matches · {result.gained.length}</h3>
          {result.gained.map((s) => (
            <details key={s.name}>
              <summary>{s.name} · See evidence</summary>
              <p>{s.evidence}</p>
            </details>
          ))}
          <h3>Lost matches</h3>
          <p>{result.lost.map((s) => s.name).join(", ") || "None"}</p>
          <h3>Still missing in both</h3>
          <p>
            {result.missing
              .filter((x) => !result.lost.includes(x))
              .map((s) => s.name)
              .join(", ") || "None"}
          </p>
          <small>
            Confirm you can demonstrate each new skill before including it.
          </small>
        </section>
      )}
    </>
  );
}
function Coach({
  question,
  answer,
  skill,
  onTip,
}: {
  question: string;
  answer: string;
  skill: string;
  onTip: (tip: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [review, setReview] =
      useState<Awaited<ReturnType<typeof import("./coach").reviewAnswer>>>(),
    [error, warn] = useState("");
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function ask() {
    setBusy(true);
    warn("");
    try {
      const { reviewAnswer } = await import("./coach");
      const data = await reviewAnswer(answer, skill, question);
      setReview(data);
      if (active.current) onTip(data.tip);
    } catch {
      warn(
        "The local model could not run. Retry with a longer sentence or reload to download the model.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="highlight" style={{ overflowWrap: "anywhere" }}>
      <b>AI interview coach · MiniLM</b>
      {review ? (
        <>
          <p>
            <b>Closest passage</b>
          </p>
          <p>“{review.quote}”</p>
          <p>
            {!review.related
              ? "The model found little connection to " +
                skill +
                ". Give a specific example of using it."
              : review.topic === review.quote
                ? "This sentence also connects most closely to " + skill + "."
                : "Your closest connection to " +
                  skill +
                  " was “" +
                  review.topic +
                  "”"}
          </p>
          <p>
            <b>Practice next · {review.focus}</b>
          </p>
          <p>{review.tip}</p>
        </>
      ) : (
        <>
          <p>
            Compare your answer with the question, skill and interview criteria.
            Runs on this device. The first review downloads the model.
          </p>
          <button disabled={busy} onClick={ask}>
            {busy ? "Comparing passages…" : "Get AI feedback"}
          </button>
        </>
      )}
      <small role="status">
        {error ||
          "Semantic similarity is a practice cue. It cannot verify technical correctness."}
      </small>
    </div>
  );
}
export function Interview({
  log,
  report,
  record,
}: {
  report: Report;
  record: (kind: string, skill: string, summary?: string) => void;
  log: Activity[];
}) {
  const skills = [...report.skills].sort(
    (a, b) => Number(a.matched) - Number(b.matched) || b.weight - a.weight,
  );
  const [skill, pick] = useState(skills[0]?.name || ""),
    [round, step] = useState(-1),
    [answer, type] = useState(""),
    [submitted, submit] = useState(false);
  const [mode, difficulty] = useState("Standard"),
    [light, lite] = useState(false);
  const [history, add] = useState<ReturnType<typeof feedback>[]>([]);
  const result = history[round];
  const question =
    round === 0
      ? mode === "Foundation"
        ? "Explain " +
          skill +
          " to a new teammate. When would it help in a " +
          report.title +
          " role?"
        : mode === "Advanced"
          ? "Design a solution using " +
            skill +
            " for a " +
            report.title +
            " role with tenfold growth. Which bottleneck would you measure first?"
          : "For the " +
            (report.title || "target") +
            " role, describe how you used or would use " +
            skill +
            " to solve a concrete problem."
      : round === 1
        ? history[0]?.follow
        : history[1]?.checks.some((c) => c.name === "Evidence" && !c.pass) &&
            !history[0]?.follow.includes("verify")
          ? "What concrete test would expose a failure in your " +
            skill +
            " approach? Describe the expected result."
          : practice.get(skill)?.[2] ||
            "How would you test your solution with " +
              skill +
              " under failure conditions?";
  function start() {
    add([]);
    step(0);
    type("");
    submit(false);
  }
  if (!skills.length)
    return (
      <section>
        Add a skill to your report before starting an interview.
      </section>
    );
  return (
    <section className="mock">
      <h2>Mock interview</h2>
      <p>
        Three questions based on your target role, selected skill and first
        answer. Get instant local feedback, then request an optional AI review
        of each response.
      </p>
      {round < 0 ? (
        <>
          <label>
            Focus skill
            <select value={skill} onChange={(e) => pick(e.target.value)}>
              {skills.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} · {s.matched ? "matched" : "gap"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Difficulty
            <select value={mode} onChange={(e) => difficulty(e.target.value)}>
              {["Foundation", "Standard", "Advanced"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label className="lite">
            <input
              type="checkbox"
              checked={light}
              onChange={(e) => lite(e.target.checked)}
            />{" "}
            Lightweight mode · skip both AI downloads
          </label>
          <button className="primary" onClick={start}>
            Start mock interview
          </button>
          <Challenge />
          <h3>Recent practice</h3>
          {log
            .filter((a) => a.kind === "Mock interview")
            .slice(0, 5)
            .map((x, i) => (
              <p key={i}>
                {x.date} · {x.skill} · {x.summary || "Complete"}
              </p>
            ))}
          <small>
            Only practice summaries are saved. Answers stay in this tab.
          </small>
        </>
      ) : (
        <>
          <div className="row">
            <b>
              {skill} · Question {round + 1} of 3
            </b>
            <button
              onClick={() => {
                step(-1);
                type("");
                add([]);
              }}
            >
              Choose another skill
            </button>
          </div>
          <progress max={3} value={history.length} />
          <h3>{question}</h3>
          <textarea
            className="compact"
            aria-label="Interview response"
            placeholder="Describe the problem, your decision and how you would check the result."
            value={answer}
            maxLength={4000}
            disabled={submitted}
            onChange={(e) => type(e.target.value)}
          />
          {!submitted ? (
            <>
              <small>Write at least 20 characters.</small>
              <button
                className="primary"
                disabled={answer.trim().length < 20}
                onClick={() => {
                  const next = feedback(answer, skill);
                  if (suspectClaim(skill, answer))
                    next.follow =
                      "What small experiment could disprove your claim about " +
                      skill +
                      "? State your prediction.";
                  const all = [...history, next];
                  add(all);
                  submit(true);
                  if (round === 2) {
                    const checks = all.flatMap((h) => h.checks);
                    const weakest = next.checks
                      .map((c) => c.name)
                      .sort(
                        (a, b) =>
                          checks.filter((c) => c.pass && c.name === a).length -
                          checks.filter((c) => c.pass && c.name === b).length,
                      )[0];
                    record(
                      "Mock interview",
                      skill,
                      mode +
                        " · " +
                        checks.filter((c) => c.pass).length +
                        "/12 structure cues · Review " +
                        weakest,
                    );
                  }
                }}
              >
                Review my answer
              </button>
            </>
          ) : (
            <>
              <button
                className="link"
                onClick={() => {
                  add(history.slice(0, round));
                  submit(false);
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLTextAreaElement>(".mock textarea")
                      ?.focus(),
                  );
                }}
              >
                Revise answer
              </button>
              {!light && (
                <>
                  <TechnicalReview
                    key={"technical" + round}
                    question={question}
                    skill={skill}
                    answer={answer}
                  />
                  <Coach
                    onTip={(tip) => {
                      if (round === 0)
                        add((h) =>
                          h.map((r, i) =>
                            i === 0 ? { ...r, follow: tip } : r,
                          ),
                        );
                    }}
                    key={round}
                    question={question}
                    answer={answer}
                    skill={skill}
                  />
                </>
              )}
              <details className="explain">
                <summary>Example answer structure</summary>
                <p>
                  For a {report.title} project, I would start with a small
                  reproducible problem, compare {skill} with a simpler
                  alternative, then run both against the same inputs. I would
                  include one failure case and report the measured difference.
                </p>
                <small>
                  Adapt this to your own work and use only verified results.
                </small>
              </details>
              <h3>Answer feedback</h3>
              {result.checks.map((c) => (
                <p key={c.name}>
                  <b>{c.name}</b> · {c.pass ? "Cue detected" : c.tip}
                </p>
              ))}
              {round < 2 ? (
                <button
                  className="primary"
                  onClick={() => {
                    step(round + 1);
                    type("");
                    submit(false);
                  }}
                >
                  Next question
                </button>
              ) : (
                <>
                  <div className="highlight">
                    <b>
                      <CheckCircle2 size={16} /> Interview complete
                    </b>
                    <p>
                      For the next round, work on{" "}
                      {result.checks
                        .map((c, i) => ({
                          name: c.name,
                          hits: history.filter((h) => h.checks[i].pass).length,
                        }))
                        .sort((a, b) => a.hits - b.hits)[0]
                        .name.toLowerCase()}
                      . Keep your answer grounded in actual results.
                    </p>
                    {history.map((h, i) => (
                      <p key={i}>
                        Question {i + 1} ·{" "}
                        {h.checks.filter((c) => c.pass).length}/4 cues detected
                      </p>
                    ))}
                  </div>
                  <button onClick={start}>Practice again</button>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
