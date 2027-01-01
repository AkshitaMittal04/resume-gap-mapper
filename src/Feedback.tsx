import { useRef, useState, useEffect } from "react";
import { MessageSquarePlus, Star, X } from "lucide-react";
import "./feedback.css";

const areas = [
  "Skill analysis",
  "Learning roadmap",
  "Mock interview",
  "Job market",
  "Career paths",
  "Account",
  "General",
];
const topics = [
  "Helpful",
  "Incorrect match",
  "Missed skill",
  "Incorrect AI advice",
  "Bug",
  "Feature request",
  "Other",
];
export function Feedback({
  page,
  tab,
  compact = false,
}: {
  page: string;
  tab?: number;
  compact?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [stars, rate] = useState(0),
    [area, choose] = useState("General"),
    [topic, issue] = useState(""),
    [comment, write] = useState(""),
    [receipt, identify] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [status, show] = useState<"form" | "saved" | "removed">("form");
  function open() {
    if (status === "form" && !receipt)
      choose(
        page === "hub"
          ? (
              {
                0: "Job market",
                4: "Mock interview",
                6: "Career paths",
              } as Record<number, string>
            )[tab ?? 0] || "General"
          : page === "plan"
            ? "Learning roadmap"
            : page === "saved"
              ? "Account"
              : ["report", "signals"].includes(page)
                ? "Skill analysis"
                : "General",
      );
    ref.current?.showModal();
  }
  useEffect(() => {
    if (
      !compact &&
      new URLSearchParams(location.search).get("feedback") === "1" &&
      !ref.current?.open
    )
      open();
  }, []);
  function reset() {
    rate(0);
    write("");
    issue("");
    identify("");
    show("form");
    warn("");
  }
  async function submit(remove = false) {
    const key = receipt || crypto.randomUUID();
    identify(key);
    wait(true);
    warn("");
    try {
      const r = await fetch("/api/feedback", {
        method: remove ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          remove
            ? { receipt: key }
            : {
                receipt: key,
                area,
                rating: stars,
                topic,
                comment: comment.trim(),
              },
        ),
        signal: AbortSignal.timeout(15000),
      });
      const data = await r.json();
      if (!r.ok || !(remove ? data.removed : data.saved))
        throw Error(data.message || "Please retry.");
      write("");
      show(remove ? "removed" : "saved");
    } catch (e) {
      warn(e instanceof Error ? e.message : "Connection failed. Please retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button className="link feedback-link" onClick={open}>
        <MessageSquarePlus size={17} />
        {compact ? "Rate this analysis" : "Give feedback"}
      </button>
      <dialog
        ref={ref}
        className="feedback"
        aria-label="Product feedback"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <div className="row">
          <h2>
            {status === "saved"
              ? "Thank you for your feedback"
              : status === "removed"
                ? "Feedback removed"
                : "How was your experience?"}
          </h2>
          <button
            aria-label="Close feedback"
            disabled={busy}
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        {status === "form" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <fieldset disabled={busy}>
              <legend>Overall rating</legend>
              <div className="stars">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={i + " out of 5"}
                    aria-pressed={stars === i}
                    onClick={() => rate(i)}
                  >
                    <Star fill={i <= stars ? "currentColor" : "none"} />
                  </button>
                ))}
              </div>
              <small>
                {
                  [
                    "Choose 1 to 5 stars",
                    "Very poor",
                    "Needs work",
                    "Okay",
                    "Good",
                    "Excellent",
                  ][stars]
                }
              </small>
            </fieldset>
            <label>
              Feature
              <select
                disabled={busy}
                value={area}
                onChange={(e) => choose(e.target.value)}
              >
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label>
              Feedback type
              <select
                required
                disabled={busy}
                value={topic}
                onChange={(e) => issue(e.target.value)}
              >
                <option value="">Choose a category</option>
                {topics.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Comment (optional)
              <textarea
                disabled={busy}
                value={comment}
                maxLength={600}
                placeholder="Which skill was missed, or what could we improve?"
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <small>
              {comment.length}/600 · Please leave out names, contact information
              and private documents. Only your feedback and a random receipt are
              submitted. The owner can read your comment.{" "}
              <a href="/privacy.html" target="_blank" rel="noreferrer">
                Privacy policy
              </a>
            </small>
            <button className="primary" disabled={busy || !stars || !topic}>
              {busy ? "Sending…" : "Submit feedback"}
            </button>
          </form>
        ) : (
          <>
            {status === "saved" && (
              <>
                <p>
                  Your response was saved privately. You can withdraw it here
                  before leaving this screen.
                </p>
                <button disabled={busy} onClick={() => submit(true)}>
                  Withdraw feedback
                </button>
              </>
            )}
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                reset();
                ref.current?.close();
              }}
            >
              Done
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </>
  );
}
type Review = {
  rating: number;
  topic: string;
  area: string;
  comment: string;
  created_at: string;
};
type Data = { count: number; average: number | null; recent: Review[] };
export function FeedbackInbox() {
  const [data, set] = useState<Data>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [filter, select] = useState("");
  async function load() {
    wait(true);
    warn("");
    set(undefined);
    try {
      const res = await fetch("/api/account?op=feedback-inbox", {
        cache: "no-store",
      });
      if (!res.ok) throw Error();
      set(await res.json());
    } catch {
      warn("Unable to open feedback. Check your account and retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="explain"
      onToggle={(e) => {
        if (e.currentTarget.open && !data && !busy) void load();
      }}
    >
      <summary>Feedback inbox · owner only</summary>
      <button disabled={busy} onClick={load}>
        {busy ? "Loading…" : "Refresh feedback"}
      </button>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <h3>
            {data.count} responses{" "}
            {data.count > 0 && "· " + data.average + " / 5 average"}
          </h3>
          <label>
            Filter latest 100 responses
            <select value={filter} onChange={(e) => select(e.target.value)}>
              <option value="">All categories</option>
              {topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {data.recent
            .filter((r) => !filter || r.topic === filter)
            .map((r, i) => (
              <article key={i} className="explain">
                <b>
                  {r.rating}/5 · {r.area} · {r.topic}
                </b>
                <p>{r.comment || "No comment"}</p>
                <small>{new Date(r.created_at).toLocaleString()}</small>
              </article>
            ))}
        </>
      )}
    </details>
  );
}
