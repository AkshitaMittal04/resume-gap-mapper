import { analyze, evidencePassages, excludedSkills } from "../src/engine.ts";
import { concepts } from "../src/insights.ts";
import { env, pipeline } from "@huggingface/transformers";
import { writeFileSync } from "node:fs";
env.allowRemoteModels = false;
env.localModelPath = "./public/models/";
const model = await pipeline("feature-extraction", "minilm", {
  dtype: "q8",
  device: "cpu",
});
// A positive label means the passage deserves review for this skill, not that proficiency is proven.
const pairs = [
  ["SQL", "Wrote SQL views to track purchases", 1],
  ["Docker", "Shipped Docker containers for our API", 1],
  ["Python", "Python developer for a retail team", 1],
  ["React", "Built an internal tool with ReactJS", 1],
  ["Java", "Ran JVM workloads with Spring Boot", 1],
  ["SQL", "Joined relational tables to summarize orders", 1],
  ["Leadership", "Mentored junior engineers and managed a team", 1],
  ["Communication", "Presented quarterly results to nontechnical teams", 1],
  ["Data visualization", "Designed charts and interactive dashboards", 1],
  ["Machine learning", "Trained a predictive classifier on labeled data", 1],
  ["CI/CD", "Automated build and deployment pipelines", 1],
  ["REST APIs", "Published JSON endpoints supporting GET and POST", 1],
  ["Python", "Handled support tickets and account reviews", 0],
  ["SQL", "Used NoSQL document stores exclusively", 0],
  ["Java", "Developed JavaScript components", 0],
  ["Docker", "Coordinated a marketing campaign", 0],
  ["React", "Maintained an inventory database", 0],
  ["Leadership", "Wrote a personal blog", 0],
  ["Data visualization", "Reconciled invoices in a spreadsheet", 0],
  ["Communication", "Monitored packet drops in a network", 0],
  ["CI/CD", "Manually copied releases onto the server", 0],
  ["Machine learning", "Designed training for customer support teams", 0],
  ["Docker", "No experience with Docker", 0],
  ["SQL", "Interested in learning SQL next year", 0],
];
const rows = [];
for (const [name, text, label] of pairs) {
  const exact =
    analyze(text, name).find((s) => s.name === name)?.matched || false;
  const claims = evidencePassages(text).filter((line) => line.length >= 6);
  const eligible = claims.length > 0 && !excludedSkills(text, [name]).has(name);
  const out = await model([...claims, name + " " + concepts[name]], {
    pooling: "mean",
    normalize: true,
  });
  const vectors = out.tolist();
  out.dispose();
  const b = vectors.pop();
  const cosine = eligible
    ? Math.max(
        ...vectors.map((a) => a.reduce((sum, x, j) => sum + x * b[j], 0)),
      )
    : null;
  rows.push({
    name,
    text,
    label,
    exact,
    cosine: cosine === null ? null : +cosine.toFixed(4),
    review: exact || (eligible && cosine >= 0.32),
  });
}
function metrics(field) {
  const tp = rows.filter((r) => r[field] && r.label).length,
    fp = rows.filter((r) => r[field] && !r.label).length,
    fn = rows.filter((r) => !r[field] && r.label).length;
  return {
    tp,
    fp,
    fn,
    precision: tp / (tp + fp),
    recall: tp / (tp + fn),
    f1: (2 * tp) / (2 * tp + fp + fn),
  };
}
const timings = [];
for (let i = 0; i < 101; i++) {
  const start = performance.now();
  for (const [n, t] of pairs) analyze(t, n);
  if (i) timings.push(performance.now() - start);
}
timings.sort((a, b) => a - b);
const summary = {
  exact: metrics("exact"),
  review: metrics("review"),
  batch24Ms: { p50: timings[49], p95: timings[94] },
};
console.log(summary);
writeFileSync(
  "docs/evaluation.json",
  JSON.stringify({ summary, rows }, null, 2) + "\n",
);
await model.dispose();
