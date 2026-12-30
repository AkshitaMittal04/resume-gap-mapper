import { useState, useEffect } from "react";
import type { Report } from "./main";
import { catalog, score, type Skill } from "./engine";
export function hydrate(r: Report): Report {
  return {
    ...r,
    steps: [],
    skills: r.skills.map((s) => ({
      ...(catalog.find((c) => c.name === s.name) || {
        track: "Custom",
        project: "",
        aliases: [],
      }),
      ...s,
      evidence: "",
      request: "",
    })),
  };
}
const slim = ({ name, weight, matched }: Skill) => ({ name, weight, matched });
function clean(r: Report) {
  return {
    id: r.id,
    title: r.title,
    hours: r.hours,
    done: r.done,
    skills: r.skills.map(slim),
    roles: r.roles || [],
    levels: r.levels || {},
  };
}
type Account = {
  user: string | null;
  reports?: Report[];
  providers?: string[];
};
export function Cloud({
  current,
  open,
}: {
  current: Report;
  open: (r: Report) => void;
}) {
  const [state, show] = useState<Account>(),
    [msg, note] = useState(""),
    [busy, wait] = useState(false),
    [signup, toggle] = useState(false);
  async function request(op = "list", payload?: unknown) {
    wait(true);
    note("");
    try {
      const res = await fetch(
        "/api/account?op=" + op,
        payload
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            }
          : {},
      );
      const data = await res.json();
      if (!res.ok)
        throw Error(data.message || "Unable to complete that request.");
      if (op === "social" && data.url) {
        location.assign(data.url);
        return;
      }
      if (data.ok) {
        await request();
        return;
      }
      show(data);
      if (op === "save" && data.user)
        note("Snapshot synced. Save again after changes.");
      if (payload && !data.user) note("Session ended. Sign in again.");
    } catch (e) {
      note(e instanceof Error ? e.message : "Please retry.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void request();
  }, []);
  return (
    <section className="cloud">
      <div className="row">
        <h2>Cloud reports</h2>
        {state?.user && (
          <button disabled={busy} onClick={() => request("logout", {})}>
            Sign out
          </button>
        )}
      </div>
      {state?.user ? (
        <>
          <p>
            Signed in as {state.user}. Sync stores report titles, skill
            selections, comparison roles, practice levels and progress. It
            excludes documents and evidence. Cloud snapshots are separate from
            this browser’s copies.
          </p>
          {current.id && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => request("save", clean(current))}
            >
              Sync current report
            </button>
          )}
          <h3>Recent snapshots</h3>
          {!state.reports?.length && <p>No cloud reports yet.</p>}
          {state.reports?.map((r) => (
            <div key={r.id} className="row snapshot">
              <button onClick={() => open(hydrate(r))}>
                {r.title || "Untitled role"}
              </button>
              <b>{score(r.skills)}%</b>
              <button
                onClick={() => {
                  if (confirm("Remove this cloud snapshot?"))
                    request("remove", { id: r.id });
                }}
              >
                Delete
              </button>
            </div>
          ))}
          <small>
            Open a snapshot and rebuild the roadmap to restore its schedule.
            Only the latest 30 snapshots are listed.
          </small>
        </>
      ) : state ? (
        <>
          <p>
            Sign in to save snapshots across devices. Guest reports stay on this
            device unless you explicitly sync one.
          </p>
          <form
            className="auth"
            onSubmit={(e) => {
              e.preventDefault();
              const body = Object.fromEntries(new FormData(e.currentTarget));
              request(signup ? "register" : "login", body);
            }}
          >
            {signup && (
              <input
                name="name"
                placeholder="Display name"
                aria-label="Display name"
                required
                maxLength={60}
              />
            )}
            <input
              name="email"
              aria-label="Email"
              placeholder="Email"
              type="email"
              required
              autoComplete="email"
            />
            <input
              name="password"
              aria-label="Password"
              placeholder="Password · 10+ characters"
              type="password"
              minLength={10}
              maxLength={128}
              required
              autoComplete={signup ? "new-password" : "current-password"}
            />
            <button className="primary" disabled={busy}>
              {signup ? "Create account" : "Sign in"}
            </button>
          </form>
          <button
            className="link"
            onClick={() => {
              toggle(!signup);
              note("");
            }}
          >
            {signup ? "Already registered? Sign in" : "Create a free account"}
          </button>
          {state.providers?.map((p) => (
            <button
              key={p}
              onClick={() =>
                request("social", {
                  provider: p,
                  callbackURL: location.origin + "/?dashboard=1",
                })
              }
            >
              Continue with {p === "github" ? "GitHub" : "Google"}
            </button>
          ))}
        </>
      ) : null}
      <p role="status">{busy ? "Connecting…" : msg}</p>
      {!state && !busy && <button onClick={() => request()}>Retry</button>}
    </section>
  );
}
