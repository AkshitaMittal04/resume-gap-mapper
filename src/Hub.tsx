import { Paths, Overview } from "./Outlook";
import { useState } from "react";
import { Market } from "./Market";
import { Tracker, Progress } from "./Organizer";
import { Interview, Projects, Versions } from "./ReportTools";
import {
  ChartNoAxesColumn,
  ArrowLeft,
  BriefcaseBusiness,
  Flame,
  GitBranch,
  MessagesSquare,
  Files,
} from "lucide-react";
import type { Report } from "./main";
import type { Application, Activity, Opening } from "./career";
import type { useShelf } from "./Organizer";
export type Sample = {
  mode: string;
  level: string;
  role: string;
  location: string;
  company: string;
  posts: Opening[];
  time: string;
  note: string;
  filter: string;
};
const panels = [
  ["Market trends", ChartNoAxesColumn],
  ["Applications", BriefcaseBusiness],
  ["My progress", Flame],
  ["GitHub projects", GitBranch],
  ["Mock interview", MessagesSquare],
  ["Resume versions", Files],
  ["Career paths", GitBranch],
] as const;
export function Hub({
  resume,
  sync,
  report,
  tab,
  change,
  back,
  useJob,
  apps,
  activity,
  record,
  sample,
  setSample,
}: {
  resume: string;
  sync: ReturnType<typeof import("./useCareer").useCareer>["sync"];
  report: Report;
  tab: number;
  change: (tab: number) => void;
  back: (page: string) => void;
  useJob: (j: Opening) => void;
  apps: ReturnType<typeof useShelf<Application>>;
  activity: ReturnType<typeof useShelf<Activity>>;
  record: (kind: string, skill: string, summary?: string) => void;
  sample?: Sample;
  setSample: (s: Sample) => void;
}) {
  const [seed, prepare] = useState<Partial<Application>>();
  const known = new Set(
    report.skills.filter((x) => x.matched).map((x) => x.name),
  );
  return (
    <div className="hub">
      <div className="hub-title">
        <div>
          <small>RESUME GAP MAPPER</small>
          <h1>Career hub</h1>
        </div>
        <button
          className="link"
          onClick={() => back(report.id ? "report" : "input")}
        >
          <ArrowLeft />
          {report.id ? "Back to report" : "Analyzer"}
        </button>
      </div>
      {(apps.items.length > 0 || activity.items.length > 0) && (
        <Overview apps={apps.items} log={activity.items} change={change} />
      )}
      <div className="hub-menu">
        {panels.map(([label, Icon], i) => (
          <button
            key={label}
            aria-pressed={tab === i}
            onClick={() => change(i)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      {(tab === 1 || tab === 2 || sync.retry) && (
        <div className="row hub-context">
          <span role="status">{sync.message}</span>
          {sync.recover && (
            <button onClick={sync.recover}>Download unsaved copy</button>
          )}
          {sync.retry && <button onClick={sync.retry}>Retry sync</button>}
          {sync.importGuest && (
            <button onClick={sync.importGuest}>Import guest data</button>
          )}
        </div>
      )}
      {(activity.error || apps.error) && (
        <p role="alert">{activity.error || apps.error}</p>
      )}
      {(tab === 1 || tab === 2) && sync.message === "Checking account…" ? (
        <p>Loading your workspace…</p>
      ) : tab >= 3 && !report.id ? (
        <section>
          <h2>Start with a target role</h2>
          <p>
            These tools use your report to personalize the experience. Analyze a
            resume, open a saved report or use our example.
          </p>
          <div className="row">
            <button className="primary" onClick={() => back("input")}>
              Analyze a resume
            </button>
            <a href="/?demo=1">Explore the demo</a>
          </div>
        </section>
      ) : tab === 0 ? (
        <Market
          sample={sample}
          setSample={setSample}
          known={known}
          useJob={useJob}
          track={(j) => {
            prepare({ company: j.company, role: j.title, url: j.url || "" });
            change(1);
          }}
        />
      ) : tab === 1 ? (
        <Tracker
          apps={apps.items}
          save={apps.save}
          seed={seed}
          clear={() => prepare(undefined)}
        />
      ) : tab === 2 ? (
        <Progress log={activity.items} clear={() => activity.save([])} />
      ) : (
        <>
          <p className="hub-context">
            Current report · <strong>{report.title || "Untitled role"}</strong>
          </p>
          {tab === 6 ? (
            <Paths resume={resume} report={report} />
          ) : tab === 3 ? (
            <Projects report={report} record={record} log={activity.items} />
          ) : tab === 4 ? (
            <Interview log={activity.items} report={report} record={record} />
          ) : (
            <Versions report={report} />
          )}
        </>
      )}
    </div>
  );
}
