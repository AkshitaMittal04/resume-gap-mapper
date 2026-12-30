import test from "node:test";
import assert from "node:assert/strict";
import { analyze, roadmap, score } from "../src/engine.ts";
test("aliases and deduplication", () =>
  assert.deepEqual(
    analyze("ReactJS", "React, React.js").map((x) => x.matched),
    [true],
  ));
test("boundaries", () =>
  assert.equal(
    score(analyze("JavaScript C++ GitHub NoSQL", "Java C Git SQL")),
    0,
  ));
test("section weighting", () =>
  assert.equal(
    score(analyze("SQL", "Required: SQL\nPreferred skills\nPython")),
    67,
  ));
test("required wins", () =>
  assert.equal(
    analyze("", "Preferred: Python\nRequired: Python")[0].weight,
    2,
  ));
test("prerequisites before advanced tools", () =>
  assert.deepEqual(
    roadmap(analyze("", "Kubernetes\nBonus: Docker"), 6).map((x) => [
      x.name,
      x.end,
    ]),
    [
      ["Docker", 1],
      ["Kubernetes", 2],
    ],
  ));
test("manual additions are literal", () =>
  assert.equal(analyze("abc", "abc", [".*"])[0].matched, false));
test("no requirements", () => assert.deepEqual(analyze("SQL", ""), []));
test("full coverage leaves no gaps", () =>
  assert.deepEqual(roadmap(analyze("Postgres", "PostgreSQL"), 8), []));
test("custom skill names never traverse inherited object keys", () => {
  const skills = analyze("", "", ["constructor", "__proto__"]);
  assert.equal(roadmap(skills, 4).length, 2);
});
