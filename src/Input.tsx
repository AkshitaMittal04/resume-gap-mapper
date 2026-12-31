import { JobPicker } from "./JobPicker";
import { useRef, useState } from "react";
import {
  FileText,
  BriefcaseBusiness,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Upload,
  ClipboardPaste,
  RotateCcw,
} from "lucide-react";
import { extract } from "./read";
export const sample = [
  "Frontend Developer\nBuilt accessible React dashboards using JavaScript, HTML, CSS and REST APIs. Used Git for code reviews and wrote unit tests with Jest.",
  "Frontend Engineer\n\nRequired skills\nJavaScript, TypeScript, React, HTML, CSS and REST APIs. Experience with Git and automated tests using Jest.\n\nNice to have\nNext.js, Playwright and CI/CD.",
];
export function Input({
  cv,
  jd,
  setCv,
  setJd,
  run,
}: {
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
  const picker = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const [progress, report] = useState("");
  const [scans, setScans] = useState(0);
  async function upload(file?: File) {
    if (!file || busy) return;
    warn("");
    const controller = new AbortController();
    active.current = controller;
    report("Reading file…");
    setScans(0);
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
      if (active.current === controller) loading(false);
    }
  }
  return (
    <>
      <div className="hero">
        <h1>
          Find your <em>skill gaps.</em>
        </h1>
        <p>
          Compare your resume with a job description and get a personalized
          learning roadmap.
        </p>
      </div>
      <div className="pair">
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
                  {busy ? progress : "Drop your resume here"}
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
          {busy && (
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
            <button className="link" onClick={() => browse(true)}>
              Find jobs
            </button>
            {jd && (
              <button className="link" onClick={() => setJd("")}>
                Clear
              </button>
            )}
          </div>
          <div className="field">
            <textarea
              aria-label="Job description"
              value={jd}
              maxLength={50000}
              placeholder="Paste the job description here, including required skills, responsibilities and qualifications…"
              onChange={(e) => setJd(e.target.value)}
            />
            <small>{jd.length.toLocaleString()} characters</small>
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
        <ShieldCheck /> Your documents stay in this browser.
      </p>
      <div className="features">
        <b>After analysis</b>
        {!cv && !jd && !busy && (
          <a href="/?demo=1" className="demo-link">
            Explore a sample report <ArrowRight />
          </a>
        )}
        <span>Review AI suggestions</span>
        <span>Inspect GitHub projects</span>
        <span>Compare 20 roles</span>
        <span>Practice interviews</span>
      </div>
    </>
  );
}
