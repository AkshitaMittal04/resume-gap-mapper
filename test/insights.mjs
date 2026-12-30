import test from "node:test";
import assert from "node:assert/strict";
import {
  roleFrom,
  optimize,
  projected,
  related,
  improve,
  parents,
} from "../src/insights.ts";
import { analyze, roadmap, prerequisites } from "../src/engine.ts";
import { dependency, pathSkills, inspectRepo } from "../src/github.ts";
test("explicitly disclaimed and planned skills do not receive automatic credit", () => {
  const rows = analyze(
    "No experience with Docker, but used SQL. Planning to learn Java",
    "Docker SQL Java",
  );
  assert.deepEqual(
    rows.filter((s) => s.matched).map((s) => s.name),
    ["SQL"],
  );
});
test("prioritizes the skill shared by multiple postings", () => {
  const roles = ["SQL React", "Python SQL", "Docker SQL"].map((row) =>
    roleFrom("HTML", row),
  );
  assert.deepEqual(optimize(roles, 1), ["SQL"]);
  assert.equal(projected(roles[0], ["SQL"]), 50);
  assert.equal(projected(roles[0], []), 0);
});
test("stops after the target is met", () =>
  assert.deepEqual(optimize([roleFrom("React", "React CSS")], 5, 50), []));
test("empty postings have no projected coverage", () =>
  assert.equal(projected(roleFrom("SQL", ""), ["SQL"]), 0));
test("related evidence never changes the baseline", () => {
  assert.equal(related("PostgreSQL", ["SQL"])[0].name, "SQL");
  assert.equal(analyze("PostgreSQL", "SQL")[0].matched, false);
});
test("quiz levels adjust planned effort without claiming mastery", () => {
  const skills = analyze("", "Python");
  assert.deepEqual(
    [0, 1, 2].map((level) => roadmap([{ ...skills[0], level }], 4)[0].end),
    [3, 2, 1],
  );
});
test("prerequisite graph is acyclic", () => {
  const visit = (name, seen) => {
    assert.ok(!seen.includes(name));
    parents(name).forEach((p) => visit(p, seen.concat(name)));
  };
  Object.keys(prerequisites).forEach((x) => visit(x, []));
});
test("repository evidence classifies imports and source files", () => {
  assert.equal(dependency("@playwright/test"), "Playwright");
  assert.deepEqual(pathSkills("app.tsx"), ["TypeScript"]);
  assert.deepEqual(pathSkills("docs/Dockerfile"), ["Docker"]);
});
test("repository inspector rejects arbitrary hosts", async () =>
  assert.rejects(inspectRepo("https://example.org/user/repo")));
test("resume editor uses only supplied outcomes", () =>
  assert.equal(improve("Worked on app", ""), "Contributed to app."));
