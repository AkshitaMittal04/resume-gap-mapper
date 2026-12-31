import test from "node:test";
import assert from "node:assert/strict";
import {
  compareRevision,
  demand,
  streak,
  feedback,
  deadlineLabel,
} from "../src/career.ts";
import { analyze } from "../src/engine.ts";

test("demand counts postings and employers separately", () => {
  const rows = demand([
    { company: "A", skills: ["React", "React", "SQL"] },
    { company: "A", skills: ["React"] },
    { company: "B", skills: ["SQL"] },
  ]);
  assert.deepEqual(
    rows.map((r) => [r.skill, r.count, r.employers.size]),
    [
      ["React", 2, 1],
      ["SQL", 2, 2],
    ],
  );
});
test("revision keeps job priorities and original evidence intact", () => {
  const original = analyze(
    "Built services with Python.",
    "Required: Python and SQL.",
  );
  const snapshot = structuredClone(original);
  const delta = compareRevision(original, "Used SQL to build reports.");
  assert.deepEqual(
    delta.gained.map((x) => x.name),
    ["SQL"],
  );
  assert.deepEqual(
    delta.lost.map((x) => x.name),
    ["Python"],
  );
  assert.equal(delta.before, delta.after);
  assert.deepEqual(original, snapshot);
});
test("weekly activity crosses New Year and expires after a missed week", () => {
  const log = ["2025-12-28", "2025-12-29", "2026-01-01", "2026-01-14"].map(
    (date) => ({ date }),
  );
  assert.equal(streak(log, "2026-01-04").count, 2);
  assert.equal(streak(log, "2026-01-05").active, false);
  assert.equal(streak(log, "2026-01-05").count, 2);
  assert.equal(streak(log, "2026-01-12").count, 0);
});
test("deadline labels handle leap day and missing dates", () => {
  assert.equal(deadlineLabel("2024-03-01", "2024-02-29"), "Due tomorrow");
  assert.equal(deadlineLabel("2024-02-29", "2024-03-01"), "Overdue");
  assert.equal(deadlineLabel(""), "No deadline");
});
test("interview adapts to the first missing cue", () => {
  assert.match(
    feedback("The team needed faster queries.", "SQL").follow,
    /SQL/,
  );
  assert.match(
    feedback(
      "The team needed faster queries. I added an index because latency was 300ms.",
      "SQL",
    ).follow,
    /workload/,
  );
});
