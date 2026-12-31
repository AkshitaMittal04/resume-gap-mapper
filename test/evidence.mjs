import test from "node:test";
import assert from "node:assert/strict";
import { analyze, evidencePassages, excludedSkills } from "../src/engine.ts";
import { related } from "../src/insights.ts";

test("disclaimed and future skills never become semantic candidates", () => {
  for (const line of [
    "No experience with Docker",
    "I haven’t used Docker",
    "Currently learning Docker",
    "Docker (planned)",
    "Docker — no experience",
    "I plan to learn Docker",
    "Learning goals:\nDocker\nSQL",
  ]) {
    assert.equal(analyze(line, "Docker")[0].matched, false, line);
    assert.ok(excludedSkills(line, ["Docker"]).has("Docker"), line);
  }
});
test("retain real work in mixed claims and repeated mentions", () => {
  const resume =
    "No experience with React or Docker, but built SQL views and plan to learn Python. Used React in a later project.";
  assert.deepEqual(
    analyze(resume, "React, SQL, Python, Docker")
      .filter((s) => s.matched)
      .map((s) => s.name)
      .sort(),
    ["React", "SQL"],
  );
  assert.deepEqual(
    [...excludedSkills(resume, ["React", "SQL", "Python", "Docker"])],
    ["Python", "Docker"],
  );
  assert.ok(
    evidencePassages(resume).every(
      (t) => !t.includes("Docker") && !t.includes("Python"),
    ),
  );
});
test("planned sections end at the next resume section", () => {
  assert.deepEqual(
    evidencePassages(
      "Skills to learn:\nReact\nDocker\nProjects\nBuilt a Java API",
    ),
    ["Projects", "Built a Java API"],
  );
});
test("keep technical terms and separate interview answers from evidence", () => {
  const cv =
    "Built machine learning models without using Docker. Shipped Node.js services.";
  for (const name of ["Machine learning", "Node.js"])
    assert.equal(analyze(cv, name)[0].matched, true);
  assert.equal(analyze(cv, "Docker")[0].matched, false);
  assert.equal(
    related("Used React. No experience with JavaScript", ["JavaScript"]).length,
    0,
  );
});
