import { useEffect, useRef, useState } from "react";
import { Search, X, ExternalLink } from "lucide-react";
import boards from "./boards.json";
import { analyze } from "./engine";
type Job = {
  id: string;
  title: string;
  location: string;
  url: string | null;
  updated: string;
};
type Posting = Job & { description: string };
export function JobPicker({
  onUse,
  replace,
  compare = false,
}: {
  onUse: (value: string) => void;
  replace: boolean;
  compare?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [company, setCompany] = useState("stripe"),
    [query, search] = useState(""),
    [jobs, list] = useState<Job[]>([]),
    [selected, select] = useState<Posting>(),
    [jobId, choose] = useState(""),
    [loading, wait] = useState(true),
    [error, warn] = useState(""),
    [limit, more] = useState(25),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    wait(true);
    warn("");
    select(undefined);
    if (!jobId) list([]);
    fetch("/api/jobs?company=" + company + (jobId ? "&id=" + jobId : ""), {
      signal: ctrl.signal,
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        return data;
      })
      .then((data) => {
        if (ctrl.signal.aborted) return;
        if (jobId) select(data);
        else list(data.jobs);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) warn(e.message || "Unable to load jobs.");
      })
      .finally(() => {
        if (!ctrl.signal.aborted) wait(false);
      });
    return () => ctrl.abort();
  }, [company, jobId, attempt]);
  const terms = query.toLowerCase().trim().split(/\s+/);
  const results = jobs.filter((j) =>
    terms.every((t) => (j.title + " " + j.location).toLowerCase().includes(t)),
  );
  const companyName = boards[company as keyof typeof boards];
  const text = selected
    ? (
        selected.title +
        " · " +
        companyName +
        "\n" +
        selected.description
      ).slice(0, 50000)
    : "";
  const skills = selected ? analyze("", text) : [];
  return (
    <dialog
      ref={ref}
      className="job-picker"
      aria-labelledby="job-heading"
      onClose={() => onUse("")}
    >
      <div className="job-header">
        <h2 id="job-heading">Find a job</h2>
        <button aria-label="Close jobs" onClick={() => ref.current?.close()}>
          <X />
        </button>
      </div>
      <p>
        Public openings via Greenhouse, Ashby and Lever · Your resume stays
        private.
      </p>
      {jobId ? (
        <button className="link" onClick={() => choose("")}>
          ← Back to {companyName} jobs
        </button>
      ) : (
        <div className="job-filters">
          <select
            aria-label="Employer"
            value={company}
            onChange={(e) => {
              setCompany(e.target.value);
              more(25);
            }}
          >
            {Object.entries(boards).map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
          </select>
          <label>
            <Search />
            <input
              type="search"
              aria-label="Search jobs"
              placeholder="Role or location, e.g. engineer India"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                more(25);
              }}
            />
          </label>
        </div>
      )}
      {loading ? (
        <p role="status">
          Loading {companyName} {jobId ? "description" : "openings"}…
        </p>
      ) : error ? (
        <>
          <p role="alert">{error}</p>
          <button onClick={() => retry(attempt + 1)}>Retry</button>
        </>
      ) : selected ? (
        <div className="job-preview">
          <h3>{selected.title}</h3>
          <p>
            {companyName} · {selected.location}
          </p>
          {selected.url && (
            <a href={selected.url} target="_blank" rel="noopener noreferrer">
              View employer posting <ExternalLink />
            </a>
          )}
          <h4>{skills.length} skills detected</h4>
          <div className="job-tags">
            {skills.map((s) => (
              <span key={s.name}>{s.name}</span>
            ))}
          </div>
          <p className="job-copy">{selected.description}</p>
          {text.length === 50000 && (
            <small>Only the first 50,000 characters can be imported.</small>
          )}
          <button className="primary" onClick={() => onUse(text)}>
            {compare
              ? "Add this job to comparison"
              : replace
                ? "Replace current description"
                : "Use this job"}
          </button>
        </div>
      ) : (
        <>
          <p role="status">{results.length} results · Recently updated first</p>
          <div className="job-list">
            {results.slice(0, limit).map((j) => (
              <button key={j.id} onClick={() => choose(j.id)}>
                <b>{j.title}</b>
                <small>{j.location}</small>
              </button>
            ))}
          </div>
          {!results.length && <p>Try another employer or a broader search.</p>}
          {results.length > limit && (
            <button className="link" onClick={() => more(limit + 25)}>
              Show more jobs
            </button>
          )}
        </>
      )}
    </dialog>
  );
}
