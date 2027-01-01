import { deservesReview } from "./relevance";
import { useState } from "react";
import { related, improve } from "./insights";
import type { Skill } from "./engine";
import { inspectRepo, type Evidence } from "./github";
export function Signals({
  cv,
  skills,
  confirm,
}: {
  cv: string;
  skills: Skill[];
  confirm: (name: string, source: string) => void;
}) {
  const [repo, input] = useState(""),
    [sources, setSources] = useState<Evidence[]>([]),
    [repoStatus, report] = useState(""),
    [busy, wait] = useState(false);
  const [line, write] = useState(""),
    [impact, measure] = useState("");
  const [status, notify] = useState(""),
    [semantic, set] = useState<
      { name: string; text: string; similarity: number }[]
    >([]),
    [running, run] = useState(false);
  const gaps = skills.filter((s) => !s.matched).map((s) => s.name);
  const hints = related(cv, gaps);
  function verify(name: string, source: string) {
    return gaps.includes(name) ? (
      <button className="link" onClick={() => confirm(name, source)}>
        Confirm experience
      </button>
    ) : (
      <small>
        {skills.some((x) => x.name === name)
          ? "Already matched"
          : "Outside this role"}
      </small>
    );
  }
  return (
    <>
      <section>
        <h2>Evidence review</h2>
        <p>
          Confirm only skills you can demonstrate. Related tools and similar
          language suggest possible experience. The score stays unchanged until
          you confirm.
        </p>
        {cv ? (
          <>
            {hints.map((x) => (
              <article key={x.name}>
                <b>
                  {x.name} · {x.reason}
                </b>
                <p>{x.text}</p>
                {verify(x.name, x.reason)}
              </article>
            ))}
            <button
              className="primary"
              disabled={running || !gaps.length}
              onClick={async () => {
                run(true);
                try {
                  const { nearest } = await import("./semantic");
                  const result = await nearest(cv, gaps, notify);
                  set(
                    result.filter((x) =>
                      deservesReview(x.name, x.text, x.similarity),
                    ),
                  );
                  notify(
                    "Compared up to 48 resume passages using MiniLM. We filter plans, disclaimers and incidental mentions. Below 0.32, suggestions also need a relevant action and a skill-specific cue. Check each excerpt before confirming.",
                  );
                } catch (e) {
                  console.error(e);
                  notify(
                    "Model unavailable. Retry on a stable connection in a browser with WebAssembly.",
                  );
                } finally {
                  run(false);
                }
              }}
            >
              Find semantic matches
            </button>
            <p role="status">
              {status ||
                "Optional · Downloads the model once, then compares text on your device."}
            </p>
            {semantic
              .filter((s) => gaps.includes(s.name))
              .map((s) => (
                <article key={s.name}>
                  <b>
                    {s.name} · {s.similarity.toFixed(2)} similarity
                  </b>
                  <p>{s.text}</p>
                  {verify(s.name, "User confirmed after semantic review")}
                </article>
              ))}
          </>
        ) : (
          <p>
            Resume text is excluded from saved reports. Run a fresh analysis for
            semantic review.
          </p>
        )}
      </section>
      <section>
        <h2>GitHub project evidence</h2>
        <p>
          Check a public repository you contributed to. Inspect file paths,
          dependencies and imports. Repository evidence does not establish
          authorship.
        </p>
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            wait(true);
            report("Inspecting repository…");
            setSources([]);
            try {
              const result = await inspectRepo(repo);
              setSources(result.items);
              report(result.repo + " · " + result.summary);
            } catch (e) {
              report(e instanceof Error ? e.message : "GitHub unavailable");
            } finally {
              wait(false);
            }
          }}
        >
          <input
            aria-label="GitHub repository"
            required
            value={repo}
            onChange={(e) => input(e.target.value)}
            placeholder="owner/repository"
          />
          <button disabled={busy}>Inspect repository</button>
        </form>
        <p role="status">{repoStatus}</p>
        {sources.map((s) => (
          <article key={s.name}>
            <b>{s.name}</b>
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.source} ↗
            </a>
            {verify(s.name, "User confirmed from GitHub")}
          </article>
        ))}
      </section>
      {cv && (
        <section>
          <h2>Resume bullet workshop</h2>
          <p>
            Choose a line and add a result you can verify. The draft stays
            separate from the uploaded document.
          </p>
          <select
            aria-label="Resume line"
            value=""
            onChange={(e) => write(e.target.value)}
          >
            <option value="">Choose a resume line</option>
            {cv
              .split("\n")
              .filter((t) => t.length > 12)
              .slice(0, 100)
              .map((t, i) => (
                <option key={i} value={t}>
                  {t.slice(0, 75)}
                </option>
              ))}
          </select>
          <textarea
            aria-label="Draft bullet"
            className="compact"
            maxLength={600}
            value={line}
            onChange={(e) => write(e.target.value)}
            placeholder="Worked on a job tracker…"
          />
          <input
            aria-label="Verified result"
            value={impact}
            onChange={(e) => measure(e.target.value)}
            maxLength={240}
            placeholder="Verified outcome or measured impact"
          />
          {line.trim() && (
            <div className="interview">
              <b>Review your draft</b>
              <p>{improve(line, impact)}</p>
              {!/[0-9]/.test(line + impact) && (
                <small>
                  Consider adding scale, time saved or test coverage if
                  measured.
                </small>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
