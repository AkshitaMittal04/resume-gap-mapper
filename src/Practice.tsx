import { useState } from "react";
import { parents } from "./insights";
import type { Skill } from "./engine";
type Quiz = [string, string, string, string];
const bank: Record<string, Quiz[]> = {
  Frontend: [
    [
      "What gives a button native keyboard support?",
      "Use a button element",
      "Style a div",
      "Attach a mouse listener",
    ],
    [
      "How do you prevent stale search results?",
      "Ignore superseded responses",
      "Always render the last response received",
      "Hide the search field",
    ],
  ],
  Backend: [
    ["What should an API return for malformed JSON?", "400", "200", "503"],
    [
      "How can a payment retry avoid duplicate work?",
      "Persist an idempotency key",
      "Use a longer timeout",
      "Repeat the transaction unconditionally",
    ],
  ],
  Data: [
    ["Which SQL clause filters grouped rows?", "HAVING", "WHERE", "ORDER BY"],
    [
      "How can a join inflate a sum?",
      "One row matches multiple rows",
      "Rows are sorted",
      "A field is aliased",
    ],
  ],
  "Machine learning": [
    [
      "What guards against training data leakage?",
      "Fit transforms on training data only",
      "Normalize before splitting",
      "Tune on the test set",
    ],
    [
      "Which metric emphasizes missed positives?",
      "Recall",
      "Precision",
      "Specificity",
    ],
  ],
  Infrastructure: [
    [
      "What makes releases reproducible?",
      "Pin artifact versions",
      "Use latest everywhere",
      "Patch production manually",
    ],
    [
      "What should happen when readiness fails?",
      "Stop sending new traffic",
      "Scale traffic up",
      "Erase persistent data",
    ],
  ],
  Engineering: [
    [
      "What makes a regression test valuable?",
      "It fails before a fix and passes afterward",
      "It checks only that code compiles",
      "It depends on test order",
    ],
    [
      "How do you isolate a network dependency?",
      "Inject a test double",
      "Share a production account",
      "Retry forever",
    ],
  ],
  "Product & teamwork": [
    [
      "How do you define a measurable goal?",
      "Specify a metric, target and time frame",
      "List all features",
      "Add a deadline alone",
    ],
    [
      "How can you test a workflow early?",
      "Observe users using a prototype",
      "Count lines of code",
      "Skip feedback until launch",
    ],
  ],
  Docker: [
    [
      "What defines a container image build?",
      "Dockerfile",
      "Pod manifest",
      "SQL migration",
    ],
    [
      "What reduces final image size?",
      "Copy only runtime artifacts from a build stage",
      "Keep all build tools",
      "Copy the entire host",
    ],
  ],
  Kubernetes: [
    [
      "Which object reconciles replica counts for a stateless workload?",
      "Deployment",
      "ConfigMap",
      "Secret",
    ],
    [
      "Which probe controls whether a pod receives traffic?",
      "Readiness",
      "Liveness",
      "Startup alone",
    ],
  ],
  React: [
    [
      "Which hook stores local component state?",
      "useState",
      "useMemo",
      "useRef only",
    ],
    [
      "What helps preserve identity when reordering a list?",
      "Stable data keys",
      "Random keys",
      "Array indexes",
    ],
  ],
  Python: [
    ["Which container enforces unique members?", "set", "list", "tuple"],
    [
      "Why use a generator for a large file?",
      "Lazy iteration",
      "Automatic parallelism",
      "Implicit sorting",
    ],
  ],
  TypeScript: [
    [
      "What must you do before using a value of type unknown?",
      "Narrow its type",
      "Disable strict mode",
      "Convert to any",
    ],
    [
      "What helps exhaustively check a union?",
      "A never check",
      "An implicit any",
      "An optional field alone",
    ],
  ],
};
export type Levels = Record<string, number>;
export function Practice({
  skills,
  levels,
  onLevel,
}: {
  skills: Skill[];
  levels: Levels;
  onLevel: (n: string, l: number) => void;
}) {
  const [selected, pick] = useState(
    skills.find((s) => !s.matched)?.name || skills[0]?.name,
  );
  const current = skills.find((s) => s.name === selected) || skills[0];
  if (!current) return <section>Add a skill to start practicing.</section>;
  const set = new Set(skills.map((s) => s.name));
  const roots = skills.filter((s) => !parents(s.name).some((n) => set.has(n)));
  const node = (s: Skill, path: string[]): React.ReactNode => (
    <li key={s.name}>
      <button aria-pressed={s === current} onClick={() => pick(s.name)}>
        {s.matched ? "✓ " : ""}
        {s.name}
      </button>
      {skills.some((x) => parents(x.name).includes(s.name)) && (
        <ul>
          {skills
            .filter(
              (x) => parents(x.name).includes(s.name) && !path.includes(x.name),
            )
            .map((x) => node(x, [...path, s.name]))}
        </ul>
      )}
    </li>
  );
  return (
    <div className="study">
      <section>
        <h2>Skill dependencies</h2>
        <p>
          Choose a node to practice. Indented skills build on the one above. ✓
          marks resume matches.
        </p>
        <ul className="tree">{roots.map((s) => node(s, []))}</ul>
      </section>
      <Drill
        key={current.name}
        skill={current}
        level={levels[current.name]}
        set={(v) => onLevel(current.name, v)}
      />
    </div>
  );
}
function Drill({
  skill,
  level,
  set,
}: {
  skill: Skill;
  level?: number;
  set: (v: number) => void;
}) {
  const [answers, choose] = useState<number[]>([-1, -1]),
    [answer, type] = useState(""),
    [feedback, note] = useState(""),
    [working, wait] = useState(false);
  const quiz = Object.hasOwn(bank, skill.name)
    ? bank[skill.name]
    : bank[skill.track] || bank.Engineering;
  const scored = answers.every((x) => x >= 0);
  const challenge =
    skill.project || "Create a small example and test a failure case.";
  return (
    <section>
      <small>
        {skill.track.toUpperCase()} · {skill.matched ? "MATCHED" : "GAP"}
      </small>
      <h2>{skill.name}</h2>
      <p>
        Foundations ·{" "}
        {parents(skill.name).join(", ") || "No listed prerequisite"}
      </p>
      <h3>
        {Object.hasOwn(bank, skill.name)
          ? skill.name
          : skill.track === "Custom"
            ? "Engineering"
            : skill.track}{" "}
        check
      </h3>
      {quiz.map(([q, ...choices], i) => {
        const shift = (skill.name.charCodeAt(0) + i) % 3;
        return (
          <fieldset key={q}>
            <legend>
              {i + 1}. {q}
            </legend>
            {choices.map((_, j) => {
              const idx = (j + shift) % 3;
              return (
                <label key={idx}>
                  <input
                    type="radio"
                    name={"q" + i}
                    checked={answers[i] === idx}
                    disabled={scored}
                    onChange={() => {
                      const next = answers.map((x, k) => (k === i ? idx : x));
                      choose(next);
                      if (next.every((x) => x >= 0))
                        set(next.filter((x) => x === 0).length);
                    }}
                  />
                  {choices[idx]}
                </label>
              );
            })}
            {scored && (
              <p>{answers[i] === 0 ? "Correct" : "Review · " + choices[0]}</p>
            )}
          </fieldset>
        );
      })}
      {typeof level === "number" && (
        <p className="scan">
          {level}/2 ·{" "}
          {skill.matched
            ? "Matched skills stay outside the gap plan."
            : (level === 0
                ? "Add 50% revision time"
                : level === 2
                  ? "Reduce practice time by half"
                  : "Keep standard practice hours") +
              ". Build the roadmap to apply."}
        </p>
      )}
      {scored && <button onClick={() => choose([-1, -1])}>Try again</button>}
      <h3>Practical challenge</h3>
      <p>
        Use {skill.name}. {challenge}
      </p>
      <CodePuzzle skill={skill} />
      <h3>Interview rehearsal</h3>
      <p>
        How would you use {skill.name} to solve this challenge? Include a
        trade-off and how you would test the result.
      </p>
      <textarea
        className="compact"
        placeholder="Describe your approach…"
        value={answer}
        onChange={(e) => type(e.target.value)}
        maxLength={2000}
      />
      <button
        className="link"
        disabled={working || answer.trim().length < 15}
        onClick={async () => {
          wait(true);
          try {
            const { nearest } = await import("./semantic");
            const points = ["Implementation", "Trade-offs", "Verification"];
            const scores = await nearest(answer, points, note, [
              skill.name + " " + challenge,
              "Alternative solution costs risks and tradeoffs",
              "Testing validation measured results metrics",
            ]);
            const weak = scores.at(-1)?.name;
            note(
              scores
                .map((x) => x.name + " " + x.similarity.toFixed(2))
                .join(" · ") +
                " — Semantic similarity only. Follow-up: " +
                (weak === "Verification"
                  ? "What test or metric would show this works?"
                  : weak === "Trade-offs"
                    ? "Which alternative did you reject and why?"
                    : "Which concrete implementation step comes first?"),
            );
          } catch {
            note("Model unavailable. Retry when connected.");
          } finally {
            wait(false);
          }
        }}
      >
        Evaluate answer
      </button>
      <p role="status">{feedback}</p>
    </section>
  );
}

function CodePuzzle({ skill }: { skill: Skill }) {
  const [order, arrange] = useState<number[]>([]);
  const [prompt, lines]: [string, string[]] =
    skill.track === "Data"
      ? [
          "Find skills requested by at least three roles, highest demand first.",
          [
            "SELECT skill, COUNT(DISTINCT role_id) AS demand",
            "FROM job_skills",
            "GROUP BY skill",
            "HAVING COUNT(DISTINCT role_id) >= 3",
            "ORDER BY demand DESC;",
          ],
        ]
      : skill.track === "Infrastructure"
        ? [
            "Build a Node container that caches dependencies before copying application code.",
            [
              "FROM node:24-slim",
              "WORKDIR /app",
              "COPY package*.json ./",
              "RUN npm ci",
              "COPY . .",
              'CMD ["npm", "start"]',
            ],
          ]
        : skill.track === "Backend" || skill.track === "Machine learning"
          ? [
              "Build a Python function that counts each missing skill once per role.",
              [
                "def demand(roles):",
                "    counts = {}",
                "    for role in roles:",
                "        for skill in set(role):",
                "            counts[skill] = counts.get(skill, 0) + 1",
                "    return counts",
              ],
            ]
          : [
              "Build a JavaScript function to rank uncovered skills by demand without mutating the input.",
              [
                "function rank(skills) {",
                "  const gaps = skills.filter(s => !s.matched);",
                "  gaps.sort((a, b) => b.demand - a.demand);",
                "  return gaps.map(s => s.name);",
                "}",
              ],
            ];
  const sequence = lines.map((_, i) => (i + 2) % lines.length).reverse();
  const filled = order.length === lines.length;
  return (
    <details className="puzzle">
      <summary>Code challenge · Arrange the lines</summary>
      <p>{prompt} Select each line in order.</p>
      {sequence
        .filter((i) => !order.includes(i))
        .map((i) => (
          <button key={i} onClick={() => arrange([...order, i])}>
            <code>{lines[i]}</code>
          </button>
        ))}
      <pre>{order.map((i) => lines[i]).join("\n") || "Your solution"}</pre>
      {filled && (
        <p role="status">
          {order.every((x, i) => x === i)
            ? "Correct sequence. Explain the runtime and one edge case."
            : "Review line " +
              (order.findIndex((x, i) => x !== i) + 1) +
              " and check which statements depend on earlier ones."}
        </p>
      )}
      <div className="row">
        <button
          disabled={!order.length}
          onClick={() => arrange(order.slice(0, -1))}
        >
          Undo line
        </button>
        <button onClick={() => arrange([])}>Start over</button>
      </div>
    </details>
  );
}
