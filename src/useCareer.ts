import { useState, useEffect, useRef } from "react";
import { useShelf } from "./Organizer";
import type { Application, Activity } from "./career";
type Data = { apps: Application[]; activity: Activity[] };
type Workspace = Data & { owner: string; version: number };
const endpoint = "/api/account?op=career";
export function useCareer() {
  const guestApps = useShelf<Application>("rgm-applications-v1"),
    guestLog = useShelf<Activity>("rgm-activity-v1");
  const [cloud, set] = useState<Workspace>(),
    [message, show] = useState("Checking account…"),
    [failed, fail] = useState(false);
  const state = useRef<Workspace | undefined>(undefined),
    dirty = useRef(false),
    writing = useRef(false);
  useEffect(() => {
    let generation = 0;
    async function load() {
      const ticket = ++generation;
      state.current = undefined;
      set(undefined);
      dirty.current = false;
      fail(false);
      show("Checking account…");
      try {
        const res = await fetch(endpoint, { cache: "no-store" });
        const data = await res.json();
        if (ticket !== generation) return;
        if (res.status === 401 || data.localOnly || data.user === null) {
          show(
            "Guest · Saved in this browser. Sign in through Account for cloud sync.",
          );
          return;
        }
        if (!res.ok || !data.owner) throw Error();
        state.current = data;
        set(data);
        show("Synced to your account");
      } catch {
        if (ticket === generation)
          show(
            "Cloud unavailable · Using guest storage on this device. Reload to reconnect.",
          );
      }
    }
    function leave(e: BeforeUnloadEvent) {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    void load();
    window.addEventListener("rgm-session", load);
    window.addEventListener("beforeunload", leave);
    return () => {
      generation++;
      window.removeEventListener("rgm-session", load);
      window.removeEventListener("beforeunload", leave);
    };
  }, []);
  async function flush() {
    if (writing.current) return;
    writing.current = true;
    fail(false);
    try {
      while (dirty.current && state.current) {
        const snapshot: Workspace = state.current;
        show("Saving to account…");
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(snapshot),
          keepalive: JSON.stringify(snapshot).length < 15000,
        });
        const result = await response.json();
        if (state.current?.owner !== snapshot.owner) continue;
        if (!response.ok || !result.version)
          throw Error(result.message || "Check your connection.");
        dirty.current = state.current !== snapshot;
        state.current = { ...state.current, version: result.version };
        if (!dirty.current) show("Synced to your account");
      }
    } catch (e) {
      fail(true);
      show(
        "Unsaved changes · " +
          (e instanceof Error ? e.message : "Please retry."),
      );
    } finally {
      writing.current = false;
    }
  }
  function update(patch: Partial<Data>) {
    if (!state.current) return;
    state.current = { ...state.current, ...patch };
    set(state.current);
    dirty.current = true;
    void flush();
  }
  const canImport =
    cloud && !!(guestApps.items.length || guestLog.items.length);
  function importGuest() {
    if (
      !cloud ||
      !confirm(
        "Copy guest applications, including notes, and learning history from this browser to your account? Existing account entries take priority. Guest copies remain on this device.",
      )
    )
      return;
    const apps = [...cloud.apps];
    for (const item of guestApps.items)
      if (
        !apps.some(
          (a) =>
            a.id === item.id ||
            (item.url
              ? a.url === item.url
              : a.company === item.company && a.role === item.role),
        )
      )
        apps.push(item);
    const activity = [...cloud.activity];
    for (const item of guestLog.items)
      if (
        !activity.some(
          (a) =>
            a.kind === item.kind &&
            a.skill === item.skill &&
            a.date === item.date,
        )
      )
        activity.push(item);
    update({
      apps,
      activity: activity.sort((a, b) => b.date.localeCompare(a.date)),
    });
  }
  function recover() {
    if (!state.current) return;
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { apps: state.current.apps, activity: state.current.activity },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "career-unsaved.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return {
    apps: cloud
      ? {
          items: cloud.apps,
          save: (apps: Application[]) => update({ apps }),
          error: "",
        }
      : guestApps,
    activity: cloud
      ? {
          items: cloud.activity,
          save: (activity: Activity[]) => update({ activity }),
          error: "",
        }
      : guestLog,
    sync: {
      message,
      recover: failed ? recover : undefined,
      retry: failed ? flush : undefined,
      importGuest: canImport ? importGuest : undefined,
      owner: cloud?.owner,
    },
  };
}
