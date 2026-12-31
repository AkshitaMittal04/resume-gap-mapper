import { useState } from "react";
import {
  day,
  deadlineLabel,
  streak,
  type Application,
  type Activity,
} from "./career";
import { Plus, CalendarDays, Award } from "lucide-react";
export function useShelf<T>(key: string) {
  const [items, set] = useState<T[]>(() => {
    try {
      const a = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(a) ? a : [];
    } catch {
      return [];
    }
  });
  const [error, warn] = useState("");
  function save(next: T[]) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn("");
    } catch {
      warn("Storage unavailable. Changes will last for this tab only.");
    }
  }
  return { items, save, error };
}
const stages = ["Interested", "Applied", "Interview", "Offer", "Closed"];
const empty = {
  company: "",
  role: "",
  url: "",
  notes: "",
  deadline: "",
  stage: stages[0],
  id: "",
};
export function Tracker({
  apps,
  save,
  seed,
  clear,
}: {
  apps: Application[];
  save: (a: Application[]) => void;
  seed?: Partial<Application>;
  clear: () => void;
}) {
  const [draft, edit] = useState({ ...empty, ...seed }),
    [filter, select] = useState(""),
    [error, warn] = useState("");
  function reset() {
    edit(empty);
    clear();
    warn("");
  }
  const visible = apps
    .filter((x) => !filter || filter === x.stage)
    .sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  return (
    <>
      <section>
        <h2>Application tracker</h2>
        <p>
          Manage next steps and deadlines in this browser. Dates are local. No
          emails or applications are sent.
        </p>
        <form
          className="application-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.company.trim() || !draft.role.trim())
              return warn("Enter an employer and role.");
            if (draft.url && !/^https?:\/\//i.test(draft.url))
              return warn("Use an http or https link.");
            if (
              apps.some(
                (a) =>
                  a.id !== draft.id &&
                  (draft.url
                    ? draft.url === a.url
                    : a.role.toLowerCase() ===
                        draft.role.trim().toLowerCase() &&
                      a.company.toLowerCase() ===
                        draft.company.trim().toLowerCase()),
              )
            )
              return warn("This application is already in your tracker.");
            save([
              {
                ...draft,
                role: draft.role.trim(),
                company: draft.company.trim(),
                id: draft.id || crypto.randomUUID(),
              },
              ...apps.filter((a) => a.id !== draft.id),
            ]);
            reset();
            select("");
          }}
        >
          <label>
            Company
            <input
              required
              maxLength={100}
              value={draft.company}
              onChange={(e) => edit({ ...draft, company: e.target.value })}
            />
          </label>
          <label>
            Role
            <input
              required
              maxLength={180}
              value={draft.role}
              onChange={(e) => edit({ ...draft, role: e.target.value })}
            />
          </label>
          <label>
            Deadline
            <input
              type="date"
              value={draft.deadline}
              onChange={(e) => edit({ ...draft, deadline: e.target.value })}
            />
          </label>
          <label>
            Stage
            <select
              value={draft.stage}
              onChange={(e) => edit({ ...draft, stage: e.target.value })}
            >
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Job link
            <input
              type="url"
              maxLength={2000}
              value={draft.url}
              onChange={(e) => edit({ ...draft, url: e.target.value })}
              placeholder="https://…"
            />
          </label>
          <label>
            Next step
            <input
              maxLength={300}
              value={draft.notes}
              onChange={(e) => edit({ ...draft, notes: e.target.value })}
              placeholder="Prepare a system design example"
            />
          </label>
          <button className="primary">
            <Plus />
            {draft.id ? "Save changes" : "Add application"}
          </button>
          <button type="button" onClick={reset}>
            Clear form
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
      </section>
      <section>
        <div className="row">
          <h2>Applications · {visible.length}</h2>
          <select
            aria-label="Filter by stage"
            value={filter}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">All stages</option>
            {stages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        {!visible.length && (
          <p>Add an application above or pick a posting from Market trends.</p>
        )}
        {visible.map((a) => (
          <article className="application" key={a.id}>
            <div className="row">
              <h3>
                {a.role} · {a.company}
              </h3>
              <b>{a.stage}</b>
            </div>
            <span
              className={
                a.deadline && a.deadline <= day() && a.stage !== "Closed"
                  ? "urgent"
                  : ""
              }
            >
              <CalendarDays size={15} />{" "}
              {a.stage === "Closed" ? "Closed" : deadlineLabel(a.deadline)}{" "}
              {a.deadline && " · " + a.deadline}
            </span>
            <p>{a.notes}</p>
            <div className="row">
              {a.url && /^https?:\/\//i.test(a.url) && (
                <a target="_blank" rel="noreferrer" href={a.url}>
                  Open posting ↗
                </a>
              )}
              <button
                onClick={() => {
                  edit(a);
                  warn("");
                  window.scrollTo(0, 0);
                }}
              >
                Edit
              </button>
              <button
                onClick={() => {
                  if (confirm("Remove this application?")) {
                    save(apps.filter((x) => x.id !== a.id));
                    if (draft.id === a.id) reset();
                  }
                }}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}

export function Progress({
  log,
  clear,
}: {
  log: Activity[];
  clear: () => void;
}) {
  const stats = streak(log),
    unique = new Set(log.map((x) => x.skill)).size;
  const awards: [string, boolean, string][] = [
    ["First step", !!log.length, "Log one activity"],
    [
      "Interview ready",
      log.some((x) => x.kind === "Mock interview"),
      "Finish one practice interview",
    ],
    ["Builder", log.some((x) => x.kind === "Project"), "Mark a project built"],
    ["Skill explorer", unique >= 3, "Practice three skills"],
    ["Consistency", stats.count >= 3, "Stay active three weeks in a row"],
  ];
  return (
    <>
      <section>
        <h2>Your weekly streak</h2>
        <p>
          Complete a roadmap milestone, assessment, project or mock interview to
          count a week. Weeks start Monday, using your device’s calendar. Repeat
          activities for the same skill and task count once per day.
        </p>
        <div className="stats">
          <div>
            <strong>{stats.count}</strong>Weeks in a row
          </div>
          <div>
            <strong>{log.length}</strong>Activities
          </div>
          <div>
            <strong>{unique}</strong>Skills practiced
          </div>
        </div>
        <div className="week-line">
          {stats.history.map((active, i) => (
            <span
              key={i}
              className={active ? "earned" : ""}
              aria-label={
                (i === 7 ? "This week" : 7 - i + " weeks ago") +
                (active ? " active" : " inactive")
              }
            >
              {active ? "✓" : "–"}
            </span>
          ))}
        </div>
        <p>
          Last eight weeks ·{" "}
          {stats.active
            ? "This week counted"
            : "Complete an activity this week to keep your streak going."}
        </p>
      </section>
      <section>
        <h2>Achievements</h2>
        {awards.map(([name, unlocked, tip]) => (
          <div className="award" key={name}>
            <Award />
            <div>
              <b>{name}</b>
              <small>{tip}</small>
            </div>
            <span>{unlocked ? "Earned" : "Locked"}</span>
          </div>
        ))}
      </section>
      <section>
        <div className="row">
          <h2>Recent activity</h2>
          {!!log.length && (
            <button
              onClick={() => {
                if (
                  confirm(
                    "Clear all activity and achievements on this browser?",
                  )
                )
                  clear();
              }}
            >
              Clear activity
            </button>
          )}
        </div>
        {log.slice(0, 15).map((x, i) => (
          <p key={i}>
            {x.date} · {x.kind} · {x.skill}
          </p>
        ))}
        <small>
          This history stays on this device. Editing a report leaves completed
          activity intact.
        </small>
      </section>
    </>
  );
}
