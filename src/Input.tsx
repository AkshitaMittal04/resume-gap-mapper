import { JobPicker } from "./JobPicker";
import { useRef, useState } from "react";
import {
  FileText,
  Search,
  Check,
  Target,
  Map,
  GitCompareArrows,
  MessagesSquare,
  ArrowDown,
  BriefcaseBusiness,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Upload,
  ClipboardPaste,
  RotateCcw,
} from "lucide-react";
import { analyze, score } from "./engine";
import "./landing.css";
import { extract } from "./read";
export const sample = [
  "Frontend Developer\nBuilt accessible React dashboards using JavaScript, HTML, CSS and REST APIs. Used Git for code reviews and wrote unit tests with Jest.",
  "Frontend Engineer\n\nRequired skills\nJavaScript, TypeScript, React, HTML, CSS and REST APIs. Experience with Git and automated tests using Jest.\n\nNice to have\nNext.js, Playwright and CI/CD.",
];
const exampleSkills = analyze(sample[0], sample[1]);
const coverage = score(exampleSkills);
const matches = exampleSkills.filter((s) => s.matched);
const priority = exampleSkills.find((s) => !s.matched && s.weight === 2);
function Intro() {
  return (
    <div className="intro">
      <div className="intro-copy">
        <div className="overline">
          <span />
          Resume skill analysis
        </div>
        <h1>
          See where you fit.
          <br />
          <em>Know what to learn.</em>
        </h1>
        <p>
          Compare your resume with a real job opening. See which skills you
          already show, what’s missing, and what to practice each week.
        </p>
        <div className="start-links">
          <a href="#analyzer" className="primary">
            Get started <ArrowDown />
          </a>
          <a className="sample-link" href="/?demo=1">
            Explore a sample report <ArrowRight />
          </a>
        </div>
        <small>
          Choose a job → Review evidence → Plan your week → Practice
        </small>
      </div>
      <div className="preview-stage">
        <div className="preview-sheet">
          <div className="sheet-top">
            <span>
              <BriefcaseBusiness />
              Frontend Engineer
            </span>
            <small>Sample report</small>
          </div>
          <div className="snapshot-body">
            <div className="coverage-ring">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="43"
                  fill="none"
                  stroke="#e2efe9"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="43"
                  pathLength="100"
                  strokeDasharray={coverage + " 100"}
                  fill="none"
                  stroke="#0b8875"
                  strokeWidth="8"
                  strokeLinecap="round"
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <div>
                <strong>{coverage}%</strong>
                <small>Coverage</small>
              </div>
            </div>
            <div className="preview-stats">
              <b>
                {matches.length} of {exampleSkills.length} skills matched
              </b>
              <div>
                {["React", "JavaScript", "Git"].map((name) => (
                  <span key={name}>
                    <Check />
                    {name}
                  </span>
                ))}
              </div>
              <small>Required skills count twice.</small>
            </div>
          </div>
          <div className="priority">
            <Target />
            <div>
              <small>Learn first</small>
              <strong>{priority?.name}</strong>
            </div>
            <span>Required skill</span>
          </div>
        </div>
      </div>
    </div>
  );
}
export function Input({
  openMarket,
  cv,
  jd,
  setCv,
  setJd,
  run,
}: {
  openMarket: () => void;
  cv: string;
  jd: string;
  setCv: (x: string) => void;
  setJd: (x: string) => void;
  run: () => void;
}) {
  const [paste, mode] = useState(!!cv),
    [error, warn] = useState(""),
    [busy, loading] = useState(false),
    [drag, hover] = useState(false);
  const [browsing, browse] = useState(false);
  const jobFile = useRef<HTMLInputElement>(null);
  const [readingJob, reading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const [progress, report] = useState("");
  const [scans, setScans] = useState(0);
  async function upload(file?: File, job = false) {
    if (!file || busy) return;
    warn("");
    const controller = new AbortController();
    active.current = controller;
    report("Reading file…");
    if (!job) setScans(0);
    reading(job);
    loading(true);
    try {
      const result = await extract(
        file,
        (msg) => {
          if (!controller.signal.aborted) report(msg);
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (job) {
        setJd(result.text);
        return;
      }
      setCv(result.text);
      setScans(result.scanned);
      mode(true);
    } catch (e) {
      if (controller.signal.aborted) return;
      warn(
        e instanceof Error && e.constructor === Error
          ? e.message
          : "Cannot read this file. Try pasting plain text.",
      );
    } finally {
      if (active.current === controller) {
        loading(false);
        reading(false);
      }
    }
  }
  return (
    <>
      <Intro />
      <div className="pair" id="analyzer">
        <section>
          <div className="row">
            <span className="icon">
              <FileText />
            </span>
            <h2>Your resume</h2>
            <button
              className="link"
              disabled={busy}
              onClick={() => mode(!paste)}
            >
              {paste ? (
                <>
                  <Upload /> Upload file
                </>
              ) : (
                <>
                  <ClipboardPaste /> Paste text
                </>
              )}
            </button>
          </div>
          <input
            hidden
            aria-label="Resume file"
            ref={picker}
            type="file"
            accept=".pdf,.docx,.txt"
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {paste ? (
            <textarea
              aria-label="Resume"
              maxLength={50000}
              value={cv}
              placeholder="Paste your resume here…"
              onChange={(e) => setCv(e.target.value)}
            />
          ) : (
            <button
              disabled={busy}
              className={"drop " + (drag ? "over" : "")}
              onDragOver={(e) => {
                e.preventDefault();
                hover(true);
              }}
              onDragLeave={() => hover(false)}
              onDrop={(e) => {
                e.preventDefault();
                hover(false);
                upload(e.dataTransfer.files[0]);
              }}
              onClick={() => picker.current?.click()}
            >
              <svg
                width="110"
                height="86"
                viewBox="0 0 110 86"
                aria-hidden="true"
              >
                <path fill="#cdeee4" d="M12 58Q2 23 46 15T97 45T55 76T12 58" />
                <g
                  transform="rotate(-10 50 42)"
                  stroke="#19796c"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  fill="white"
                >
                  <path d="M31 9H60L74 23V68Q74 73 69 73H31Q26 73 26 68V14Q26 9 31 9Z" />
                  <path fill="#aae2cc" d="M60 9V23H74" />
                  <path
                    strokeLinecap="round"
                    d="M36 28H48M36 38H63M36 46H62M36 54H51"
                  />
                </g>
                <circle cx="76" cy="59" r="16" fill="#11796b" />
                <path
                  stroke="white"
                  strokeWidth="2.5"
                  fill="none"
                  strokeLinecap="round"
                  d="M76 66V52M70 58L76 52L82 58"
                />
                <path
                  fill="#e5a44c"
                  d="M90 7L92 14L99 16L92 18L90 25L88 18L81 16L88 14Z"
                />
              </svg>
              <strong>
                <span role="status">
                  {busy && !readingJob ? progress : "Drop your resume here"}
                </span>
              </strong>
              {!busy && (
                <span>
                  or <u>browse files</u>
                </span>
              )}
              <small>PDF, DOCX or TXT · Up to 5 MB</small>
              <small>English scans supported · On-device OCR</small>
            </button>
          )}
          {busy && !readingJob && (
            <button
              className="link"
              onClick={() => {
                active.current?.abort();
                active.current = null;
                loading(false);
              }}
            >
              Cancel reading
            </button>
          )}
          {paste && scans > 0 && (
            <p className="scan" role="status">
              OCR recovered text from {scans} scanned{" "}
              {scans === 1 ? "page" : "pages"}. Check the spelling of skills
              before analyzing.
            </p>
          )}
        </section>
        <section>
          <div className="row">
            <span className="icon gold">
              <BriefcaseBusiness />
            </span>
            <h2>Job description</h2>

            {jd && (
              <button
                className="link"
                disabled={busy}
                onClick={() => setJd("")}
              >
                Clear
              </button>
            )}
          </div>
          <div className="job-sources">
            <button disabled={busy} onClick={() => browse(true)}>
              <Search /> Find jobs
            </button>
            <button disabled={busy} onClick={() => jobFile.current?.click()}>
              <Upload /> {jd ? "Replace from file" : "Upload job file"}
            </button>
            <input
              hidden
              ref={jobFile}
              aria-label="Job file"
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={(e) => {
                void upload(e.target.files?.[0], true);
                e.target.value = "";
              }}
            />
          </div>
          {readingJob && busy && (
            <button
              className="link"
              onClick={() => {
                active.current?.abort();
                active.current = null;
                loading(false);
                reading(false);
              }}
            >
              Cancel job upload
            </button>
          )}
          <div className="field job-entry">
            <label htmlFor="job-text">
              {jd ? "Edit job description" : "Or paste a job description below"}
            </label>
            <textarea
              id="job-text"
              disabled={readingJob && busy}
              aria-label="Job description"
              value={jd}
              maxLength={50000}
              placeholder="Copy the title, responsibilities and qualifications from a careers page, LinkedIn or a recruiter’s email."
              onChange={(e) => setJd(e.target.value)}
            />
            <small>
              {busy && readingJob
                ? progress
                : jd.length.toLocaleString() + " characters"}
            </small>
          </div>
        </section>
      </div>
      {browsing && (
        <JobPicker
          replace={!!jd}
          onUse={(text) => {
            browse(false);
            if (text) {
              setJd(text);
              warn("");
            }
          }}
        />
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            if (!cv.trim() || !jd.trim() || !paste) {
              warn("Add both a resume and a job description to continue.");
              return;
            }
            warn("");
            run();
          }}
        >
          Analyze skill gaps <ArrowRight />
        </button>
        <button
          disabled={busy}
          className="link"
          onClick={() => {
            if (cv || jd) {
              setScans(0);
              setCv("");
              setJd("");
              mode(false);
            } else {
              setCv(sample[0]);
              setJd(sample[1]);
              mode(true);
            }
            warn("");
          }}
        >
          {cv || jd ? (
            <>
              <RotateCcw /> Reset inputs
            </>
          ) : (
            <>
              <Sparkles /> Try an example
            </>
          )}
        </button>
      </div>
      <p className="privacy">
        <ShieldCheck /> Your documents stay in this browser. No sign-in needed.
      </p>
      <div className="market-invite">
        <div>
          <b>Still deciding which skills to learn?</b>
          <p>
            See which skills appear across current job postings from six
            employers.
          </p>
        </div>
        <button className="link" onClick={openMarket}>
          Explore market trends <ArrowRight />
        </button>
      </div>
      <div className="benefits">
        <h2>Put your skill report to work</h2>
        <div>
          <article>
            <GitCompareArrows />
            <h3>Choose a role</h3>
            <p>
              Compare up to 20 jobs to find the skills that matter across
              several openings.
            </p>
          </article>
          <article>
            <Map />
            <h3>Plan your week</h3>
            <p>
              Set your available hours and get an ordered plan with projects to
              build and progress to track.
            </p>
          </article>
          <article>
            <MessagesSquare />
            <h3>Prepare for interviews</h3>
            <p>
              Practice explaining a solution and try a coding challenge for a
              skill you want to improve.
            </p>
          </article>
        </div>
      </div>
    </>
  );
}
