import { FeedbackInbox } from "./Feedback";
import { AuthPanel } from "./AuthPanel";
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
      ...(s.options
        ? {
            aliases: s.options.flatMap(
              (name) => catalog.find((c) => c.name === name)?.aliases ?? [name],
            ),
          }
        : {}),
      evidence: "",
      request: "",
    })),
  };
}
const slim = ({ name, weight, matched, options, years }: Skill) => ({
  name,
  weight,
  matched,
  options,
  years,
});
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
  feedbackOwner?: boolean;
  localOnly?: boolean;
  user: string | null;
  reports?: Report[];
  providers?: string[];
  mailEnabled?: boolean;
  verified?: boolean;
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
    [hasLink, clearLink] = useState(() =>
      /^#(reset|verify)=/.test(location.hash),
    );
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
      if (data.sent) {
        note("Check your inbox for a verification link.");
        return;
      }
      if (op === "social" && data.url) {
        location.assign(data.url);
        return;
      }
      if (data.ok) {
        await request();
        return;
      }
      show(data);
      if (state && state.user !== data.user)
        window.dispatchEvent(new Event("rgm-session"));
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
    <section id="account" className="cloud">
      <div className="row">
        <h2>Cloud reports</h2>
        {state?.user && (
          <button disabled={busy} onClick={() => request("logout", {})}>
            Sign out
          </button>
        )}
      </div>
      {state?.localOnly ? (
        <p>
          Local mode · Save reports in this browser. To enable cloud accounts
          locally, configure the database and authentication secret in
          .env.local and restart the server.
        </p>
      ) : state?.user && !hasLink ? (
        <>
          <p>
            Signed in as {state.user}
            {state.verified ? " · Email verified" : ""}. Sync stores report
            titles, skill selections, comparison roles, practice levels and
            progress. It excludes documents and evidence. Cloud snapshots are
            separate from this browser’s copies.
          </p>
          {state.mailEnabled && !state.verified && (
            <button
              disabled={busy}
              className="link"
              onClick={() => request("resend", { email: state.user })}
            >
              Send verification email
            </button>
          )}
          {current.id && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => request("save", clean(current))}
            >
              Sync current report
            </button>
          )}
          {state.feedbackOwner && <FeedbackInbox key={state.user} />}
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
        <AuthPanel
          providers={state.providers || []}
          mail={!!state.mailEnabled}
          loggedIn={!!state.user}
          refresh={async () => {
            clearLink(false);
            await request();
          }}
        />
      ) : null}
      <p role="status">{busy ? "Connecting…" : msg}</p>
      {!state && !busy && <button onClick={() => request()}>Retry</button>}
    </section>
  );
}
