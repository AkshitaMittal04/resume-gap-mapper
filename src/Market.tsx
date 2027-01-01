import { History } from "./Outlook";
import { useState, useRef, useEffect } from "react";
import boards from "./boards.json";
import { mentions } from "./engine";
import { demand, type Opening } from "./career";
import { Search, ExternalLink } from "lucide-react";
const employers = Object.entries(boards);
type Job = Omit<Opening, "skills" | "description" | "company"> & { id: string };
import type { Sample } from "./Hub";
export function Market({
  sample,
  setSample,
  track,
  useJob,
  known,
}: {
  sample?: Sample;
  setSample: (s: Sample) => void;
  track: (p: Opening) => void;
  useJob: (p: Opening) => void;
  known: Set<string>;
}) {
  const [role, query] = useState(sample?.role ?? "engineer"),
    [location, place] = useState(sample?.location ?? ""),
    [company, pick] = useState(sample?.company ?? ""),
    [mode, setMode] = useState(sample?.mode || ""),
    [level, setLevel] = useState(sample?.level || ""),
    [loading, status] = useState(""),
    [error, warn] = useState(""),
    [filter, select] = useState(""),
    [more, expand] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function scan() {
    const controller = new AbortController();
    active.current = controller;
    const signal = controller.signal;
    const sources = employers.filter(([id]) => !company || company === id);
    const get = async (path: string) => {
      const res = await fetch("/api/jobs?company=" + path, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(17000)]),
      });
      if (!res.ok) throw Error();
      return res.json();
    };
    status("Checking employer boards…");
    warn("");
    const failed: string[] = [];
    const lists = await Promise.all(
      sources.map(async ([key, name]) => {
        try {
          const { jobs }: { jobs: Job[] } = await get(key);
          return jobs
            .filter(
              (j) =>
                (!level || new RegExp(level, "i").test(j.title)) &&
                (!mode ||
                  new RegExp(mode, "i").test(j.location + " " + j.title)) &&
                role
                  .toLowerCase()
                  .trim()
                  .split(/\s+/)
                  .every((term) => j.title.toLowerCase().includes(term)) &&
                j.location
                  .toLowerCase()
                  .includes(location.toLowerCase().trim()),
            )
            .slice(0, company ? 12 : 3)
            .map((j) => ({ ...j, key, name }));
        } catch {
          failed.push(name);
          return [];
        }
      }),
    );
    if (signal.aborted) return;
    const queue = lists.flat(),
      posts: Opening[] = [];
    let finished = 0;
    async function worker() {
      while (queue.length && !signal.aborted) {
        const j = queue.shift()!;
        try {
          const { description } = await get(j.key + "&id=" + j.id);
          if (signal.aborted) return;
          const skills = mentions(j.title + "\n" + description.slice(0, 49000));
          posts.push({
            company: j.name,
            title: j.title,
            location: j.location,
            updated: j.updated,
            url: j.url,
            description,
            skills,
          });
        } catch {
          /* Count failures separately from postings with no detected skills. */
        }
        if (!signal.aborted)
          status(
            "Read " + ++finished + " of " + lists.flat().length + " postings…",
          );
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    if (signal.aborted) return;
    const note = [
      failed.length ? "Unavailable boards · " + failed.join(", ") : "",
      finished > posts.length
        ? finished - posts.length + " postings could not be read."
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    status("");
    select("");
    expand(false);
    setSample({
      role,
      location,
      company,
      level,
      mode,
      posts: [
        ...new Map(
          posts.map((p) => [p.url || p.company + p.title + p.location, p]),
        ).values(),
      ].sort((a, b) => b.updated.localeCompare(a.updated)),
      time: new Date().toLocaleString(),
      filter: [
        role.trim() || "All roles",
        location.trim() || "All locations",
        company ? sources[0][1] : employers.length + " boards",
      ].join(" · "),
      note,
    });
    if (!posts.length)
      warn(
        failed.length === sources.length
          ? "Could not load the boards. Please retry."
          : "No readable openings found. Try a broader role or location.",
      );
  }
  const posts = sample?.posts ?? [],
    rows = demand(posts);
  const shown = posts.filter((p) => !filter || p.skills.includes(filter));
  return (
    <>
      <section className="market">
        <h2>Job market intelligence</h2>
        <p>
          Which skills do employers mention? Check up to three recent openings
          per company or twelve for one employer.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!loading) void scan();
          }}
        >
          <label>
            Job title
            <input
              value={role}
              placeholder="e.g. engineer"
              onChange={(e) => query(e.target.value)}
            />
          </label>
          <label>
            Location
            <input
              value={location}
              placeholder="Any location"
              onChange={(e) => place(e.target.value)}
            />
          </label>
          <label>
            Job boards
            <select value={company} onChange={(e) => pick(e.target.value)}>
              <option value="">All {employers.length} employers</option>
              {employers.map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Seniority
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">All titles</option>
              <option value="intern|junior|graduate|entry|associate">
                Early career
              </option>
              <option value="senior|staff|lead|principal|manager">
                Experienced
              </option>
            </select>
          </label>
          <label>
            Work setting
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="">Any setting</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="on.?site|in.?office">On-site</option>
            </select>
          </label>
          <button className="primary" disabled={!!loading}>
            <Search /> Analyze market
          </button>
        </form>
        <small>
          Seniority and work setting filters use explicit words in titles and
          locations.
        </small>
        {loading && (
          <div className="row">
            <p role="status">{loading}</p>
            <button
              onClick={() => {
                active.current?.abort();
                status("");
              }}
            >
              Cancel
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {sample && (
          <p>
            {sample.filter} · Checked {sample.time}
            <br />
            {sample.note}
          </p>
        )}
        {!sample && !loading && (
          <div className="source-list">
            {employers.map(([id, name]) => (
              <span key={id}>{name}</span>
            ))}
          </div>
        )}
      </section>
      {!posts.length && <History />}
      {!!posts.length && (
        <>
          <div className="stats">
            <div>
              <strong>{posts.length}</strong>Postings analyzed
            </div>
            <div>
              <strong>{new Set(posts.map((j) => j.company)).size}</strong>
              Employers
            </div>
            <div>
              <strong>{rows.length}</strong>Distinct skills
            </div>
          </div>
          <section>
            <h2>Most mentioned skills</h2>
            <p>
              Select a skill to see its source postings. Each posting counts
              once per skill. Mentions include preferred skills and may include
              company background. This sample covers the selected boards only.
            </p>
            {rows.slice(0, more ? rows.length : 10).map((row) => (
              <button
                key={row.skill}
                className="demand-bar"
                aria-pressed={filter === row.skill}
                onClick={() => select(filter === row.skill ? "" : row.skill)}
              >
                <b>
                  {row.skill}
                  {known.has(row.skill) ? " ✓" : ""}
                </b>
                <progress value={row.count} max={posts.length} />
                <span>
                  {row.count}/{posts.length} ·{" "}
                  {Math.round((100 * row.count) / posts.length)}%
                </span>
              </button>
            ))}
            {!rows.length && <p>No catalog skills detected.</p>}
            {known.size > 0 && <p>✓ Matched in your current report</p>}
            {rows.length > 10 && (
              <button className="link" onClick={() => expand(!more)}>
                {more ? "Show top 10" : "Show all skills"}
              </button>
            )}
          </section>
          <section>
            <div className="row">
              <h2>Source postings · {shown.length}</h2>
              {filter && (
                <button onClick={() => select("")}>
                  Clear {filter} filter
                </button>
              )}
            </div>
            {shown.map((j, i) => (
              <details key={j.company + j.url + i} className="source-post">
                <summary>
                  {j.title} · {j.company}
                </summary>
                <p>
                  {j.location} · Updated{" "}
                  {new Date(j.updated).toLocaleDateString()}
                </p>
                <div className="source-list">
                  {j.skills.map((n) => (
                    <span key={n}>{n}</span>
                  ))}
                </div>
                <div className="row">
                  <button className="link" onClick={() => useJob(j)}>
                    Use in analyzer
                  </button>
                  <button onClick={() => track(j)}>Track application</button>
                  {j.url && (
                    <a href={j.url} target="_blank" rel="noreferrer">
                      Original posting <ExternalLink />
                    </a>
                  )}
                </div>
              </details>
            ))}
          </section>
        </>
      )}
      {!!posts.length && <History />}
    </>
  );
}
