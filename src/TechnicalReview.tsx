import { suspectClaim } from "./claims";
import { practice } from "./practice.mjs";
import { useEffect, useState, useRef } from "react";
const facts = new Map([
  [
    "HTML",
    "Native buttons support keyboard interaction by default. Adding a role to a generic div does not supply keyboard behavior.",
  ],
  [
    "CSS",
    "The cascade considers origin, importance and layers before specificity. Source order breaks ties between otherwise equal rules.",
  ],
  [
    "Node.js",
    "CPU-heavy synchronous work can block the event loop. Making a function async does not automatically move its work to a worker thread.",
  ],
  [
    "REST APIs",
    "Idempotence concerns the intended effect of repeated requests. Repeating DELETE can yield a different response status even when the method is idempotent.",
  ],
  [
    "Machine learning",
    "Fit preprocessing steps only on training data to avoid leakage. Use validation data for tuning and a held-out test set for final evaluation.",
  ],
  [
    "PostgreSQL",
    "An index is not guaranteed to be used. Compare query plans with representative data. EXPLAIN ANALYZE runs the statement.",
  ],
  [
    "MongoDB",
    "A write to a single document is atomic. A multi-document operation is not automatically atomic as a whole.",
  ],
  [
    "SQL",
    "Indexes can speed up selective reads. Maintaining indexes adds storage and write overhead. Check execution plans and benchmark the workload.",
  ],
  [
    "TypeScript",
    "TypeScript interfaces, annotations and assertions are erased during compilation. They do not validate external data at runtime. Validate untrusted input with runtime checks.",
  ],
  [
    "React",
    "State updates schedule a render. A handler sees the state snapshot from its render. Use functional updates when the next state depends on queued updates. Avoid mutating state directly.",
  ],
  [
    "JavaScript",
    "An async function returns a promise. Await suspends that function until settlement. It does not block the whole event loop or automatically run CPU work on another thread.",
  ],
  [
    "Python",
    "Lists are mutable. Tuples cannot have elements reassigned but can contain mutable objects. Assignment binds a name and does not copy the object.",
  ],
  [
    "Docker",
    "Containers share the host kernel on Linux. Images are templates. Container writable layers disappear when containers are removed. Volumes can persist independently.",
  ],
  [
    "Kubernetes",
    "A Deployment manages replicated Pods using ReplicaSets. A Service provides a stable network endpoint. Readiness controls traffic eligibility and liveness can trigger a restart.",
  ],
  [
    "Git",
    "Revert makes a new commit reversing changes. Reset moves the branch pointer and can change the index and working tree. Rewriting shared history requires coordination.",
  ],
  [
    "Java",
    "Java passes arguments by value, including copies of object references. Reference equality and logical equality can differ.",
  ],
  [
    "Playwright",
    "Locators resolve when used and actions automatically wait for actionability. Retrying assertions are preferable to arbitrary sleeps.",
  ],
  [
    "CI/CD",
    "Continuous delivery keeps software releasable and can include manual production approval. Continuous deployment automatically releases changes that pass the pipeline.",
  ],
  [
    "Next.js",
    "In the App Router, pages and layouts default to server components. Interactive state and event handlers need a client component boundary.",
  ],
]);
export function TechnicalReview({
  answer,
  question,
  skill,
}: {
  answer: string;
  question: string;
  skill: string;
}) {
  const worker = useRef<Worker | null>(null);
  const [status, setStatus] = useState(""),
    [text, write] = useState(""),
    [error, warn] = useState("");
  const reference = facts.get(skill),
    resource = practice.get(skill)?.[1];
  function stop() {
    worker.current?.terminate();
    worker.current = null;
  }
  useEffect(() => () => stop(), []);
  const claim = suspectClaim(skill, answer);
  function start() {
    write("");
    warn("");
    setStatus("Starting local model…");
    const fail = () => {
      stop();
      setStatus("");
      write("");
      warn(
        "Could not run the model. Check your connection and available memory, or use MiniLM below.",
      );
    };
    try {
      const w = new Worker(new URL("./reviewer.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      w.onerror = fail;
      let output = "";
      w.onmessage = ({ data }) => {
        if (w !== worker.current) return;
        if (data.error) return fail();
        if (data.status) setStatus(data.status);
        if (data.chunk) {
          output += data.chunk;
          write(output);
        }
        if (data.done) {
          if (!output.trim()) return fail();
          stop();
          setStatus("");
        }
      };
      w.postMessage({ skill, answer, question, reference, claim });
    } catch {
      fail();
    }
  }
  return (
    <section className="technical" style={{ overflowWrap: "anywhere" }}>
      <h3>Technical review · Qwen2.5</h3>
      {claim && reference && (
        <div className="highlight" data-testid="claim-check">
          <b>Check this claim · practice rule</b>
          <p>“{claim}”</p>
          <p>{reference}</p>
        </div>
      )}
      <p>
        Generate feedback on your device. Your browser caches the model when
        possible. First use downloads about 520 MB from Hugging Face. Best on a
        laptop with Wi-Fi. Answers stay here.
      </p>
      {!status && !text && (
        <button className="primary" onClick={start}>
          Check technical accuracy
        </button>
      )}
      {status && (
        <button
          onClick={() => {
            stop();
            setStatus("");
            write("");
          }}
        >
          Cancel review
        </button>
      )}
      <p role="status">{error || status}</p>
      {text && (
        <p data-testid="generated-review" style={{ whiteSpace: "pre-wrap" }}>
          <b>Generated suggestion</b>
          {"\n"}
          {text}
        </p>
      )}
      {reference && (
        <details>
          <summary>Reference for {skill}</summary>
          <p>{reference}</p>
          {resource && (
            <a href={resource} target="_blank" rel="noreferrer">
              Study {skill} documentation ↗
            </a>
          )}
        </details>
      )}
      <small>
        AI suggestions can be wrong. Verify claims with documentation or tests.
        {!reference && " No prepared reference for this skill."}
      </small>
    </section>
  );
}
