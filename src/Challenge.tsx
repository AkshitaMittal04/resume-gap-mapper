import { useEffect, useState, useRef } from "react";
export function Challenge() {
  const [code, edit] = useState(
      "function unique(items) {\n  // Return a new array\n}",
    ),
    [result, show] = useState(""),
    [busy, run] = useState(false);
  const cancel = useRef(() => {});
  useEffect(() => () => cancel.current(), []);
  function check() {
    const worker = new Worker(
      new URL("./challenge.worker.ts", import.meta.url),
      { type: "module" },
    );
    run(true);
    show("Loading isolated JavaScript runtime…");
    const timer = setTimeout(
      () => finish("Time limit reached. Check for loops or retry."),
      15000,
    );
    cancel.current = () => {
      worker.terminate();
      clearTimeout(timer);
    };
    function finish(msg: string) {
      cancel.current();
      run(false);
      show(msg);
    }
    worker.onmessage = ({ data }) =>
      finish(
        data
          ? data.filter(Boolean).length +
              "/5 tests passed. " +
              [
                "Order",
                "Empty input",
                "Duplicates",
                "Case sensitivity",
                "Special keys",
              ]
                .map((x, i) => x + " " + (data[i] ? "✓" : "×"))
                .join(" · ")
          : "Unable to load the interpreter.",
      );
    worker.onerror = () => finish("Unable to run this exercise.");
    worker.postMessage(code);
  }
  return (
    <details className="explain">
      <summary>JavaScript coding round · 5 tests</summary>
      <p>
        Remove duplicate strings and preserve first appearance. Treat uppercase
        and lowercase as distinct. Runs in an isolated QuickJS worker with a
        time and memory limit.
      </p>
      <textarea
        className="compact"
        aria-label="JavaScript solution"
        value={code}
        maxLength={4000}
        onChange={(e) => edit(e.target.value)}
      />
      <button disabled={busy} onClick={check}>
        Run tests
      </button>
      <p role="status">{result}</p>
    </details>
  );
}
