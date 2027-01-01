import { deservesReview } from "../src/relevance.ts";
import { analyze, evidencePassages, excludedSkills } from "../src/engine.ts";
import { concepts } from "../src/insights.ts";
import { env, pipeline } from "@huggingface/transformers";
import { writeFileSync, readFileSync } from "node:fs";
const examples = [
  [
    "SQL",
    "merged order tables using left joins",
    "optimized database queries",
    "query execution plans",
  ],
  [
    "Java",
    "implemented a Spring Boot service",
    "profiled JVM memory",
    "JVM garbage collectors",
  ],
  [
    "REST APIs",
    "delivered JSON resources over HTTP",
    "designed GET and POST routes",
    "HTTP response codes",
  ],
  [
    "Docker",
    "packaged a service into a container image",
    "authored multi-stage Dockerfiles",
    "container builds",
  ],
  [
    "Kubernetes",
    "managed cluster rollouts with Helm",
    "debugged crashing pods",
    "pod scheduling",
  ],
  [
    "CI/CD",
    "automated builds on each commit",
    "configured deployment workflows",
    "release automation",
  ],
  [
    "Machine learning",
    "trained a fraud classifier",
    "validated regression models",
    "predictive algorithms",
  ],
  [
    "Data visualization",
    "plotted sales trends in Tableau",
    "built interactive charts",
    "visual reporting",
  ],
  [
    "Data analysis",
    "explored sales datasets for seasonality",
    "calculated churn by cohort",
    "exploratory statistics",
  ],
  [
    "React",
    "composed a page from JSX components",
    "wrote custom hooks for form state",
    "JSX component design",
  ],
  [
    "Python",
    "automated reporting with pandas",
    "implemented Django views",
    "Flask web development",
  ],
  [
    "Unit testing",
    "wrote assertions for isolated functions",
    "mocked dependencies in Jest",
    "isolated specification tests",
  ],
  [
    "AWS",
    "set up S3 lifecycle policies",
    "deployed workloads to Lambda",
    "EC2 instance types",
  ],
  [
    "Leadership",
    "mentored new team members",
    "coached a team through reorganization",
    "team supervision",
  ],
  [
    "Communication",
    "presented results to directors",
    "explained design choices to customers",
    "public speaking",
  ],
  [
    "Collaboration",
    "coordinated work across departments",
    "partnered with peers on delivery",
    "team dynamics",
  ],
];
const rows = [];
for (const [name, a, b, c] of examples) {
  const positive = [
    "Used " + name + " on a production service.",
    name + " project at university.",
    "Completed coursework in " + name + ".",
    "Maintained a project using " + name + ".",
    "I " + a + ".",
    "Last summer I " + b + ".",
    "Portfolio project where I " + a + " and " + b + ".",
  ];
  const negative = [
    "No experience with " + name + ".",
    "I plan to learn " + name + " next year.",
    "My manager used " + name + ".",
    "I was recruiting " + name + " developers.",
    "Organized travel for a conference on " + c + ".",
    "I ordered training books on " + c + ".",
    "Managed a retail store inventory.",
    "Filed tax documents for a publisher.",
  ];
  for (const [label, list] of [
    [1, positive],
    [0, negative],
  ])
    for (const text of list) rows.push({ name, text, label });
}
const challenge = process.argv.includes("--challenge");
if (challenge || process.argv.includes("--reserve")) {
  rows.length = 0;
  for (const [name, text, label] of JSON.parse(
    readFileSync(
      challenge ? "test/challenge.json" : "test/reserve.json",
      "utf8",
    ),
  ))
    rows.push({ name, text, label });
}
env.allowRemoteModels = false;
env.localModelPath = "./public/models/";
const base = process.memoryUsage().rss;
const model = await pipeline("feature-extraction", "minilm", {
  dtype: "q8",
  device: "cpu",
});
const costs = [];
for (const r of rows) {
  const start = performance.now(),
    { name, text } = r;
  r.keyword = text.toLowerCase().includes(name.toLowerCase());
  r.alias = analyze(text, name).some((s) => s.name === name && s.matched);
  const passages = evidencePassages(text).filter((p) => p.length >= 6);
  const eligible = passages.length && !excludedSkills(text, [name]).has(name);
  const out = await model([text, ...passages, name + " " + concepts[name]], {
    pooling: "mean",
    normalize: true,
  });
  const vs = out.tolist();
  out.dispose();
  const query = vs.pop();
  const sim = (v) => v.reduce((a, x, i) => a + x * query[i], 0);
  r.semantic = sim(vs.shift()) >= 0.32;
  r.hybrid =
    r.alias ||
    Boolean(
      eligible && vs.some((v, i) => deservesReview(name, passages[i], sim(v))),
    );
  costs.push(performance.now() - start);
}
function measure(field) {
  const n = (label, pred) =>
    rows.filter((r) => r.label === label && r[field] === pred).length;
  const tp = n(1, true),
    fp = n(0, true),
    fn = n(1, false),
    tn = n(0, false);
  return {
    tp,
    fp,
    fn,
    tn,
    precision: tp / (tp + fp),
    recall: tp / (tp + fn),
    f1: (2 * tp) / (2 * tp + fp + fn),
    falsePositiveRate: fp / (fp + tn),
    falseNegativeRate: fn / (fn + tp),
  };
}
costs.sort((a, b) => a - b);
const summary = {
  count: rows.length,
  p50ms: costs[Math.floor(costs.length / 2)],
  p95ms: costs[Math.ceil(costs.length * 0.95) - 1],
  rssDeltaMB: (process.memoryUsage().rss - base) / 1e6,
  ...Object.fromEntries(
    ["keyword", "alias", "semantic", "hybrid"].map((f) => [f, measure(f)]),
  ),
};
console.log(JSON.stringify(summary));
writeFileSync(
  challenge
    ? "docs/challenge.json"
    : process.argv.includes("--reserve")
      ? "docs/reserve.json"
      : "docs/benchmark.json",
  JSON.stringify({ summary, rows }, null, 2) + "\n",
);
await model.dispose();
