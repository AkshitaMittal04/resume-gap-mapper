import test from "node:test";
import assert from "node:assert/strict";
import { analyze, score, evidenceKind, mentions } from "../src/engine.ts";
import { compareRevision } from "../src/career.ts";
import { collect } from "../cloud/market.mjs";
import market from "../api/history.js";
test("one-of groups allow either choice and retain both market mentions", () => {
  const skills = analyze("Built tools in Go", "Go or Rust");
  assert.equal(score(skills), 100);
  assert.equal(
    compareRevision(skills, "Developed a parser in Rust").after,
    100,
  );
  assert.deepEqual(mentions("Go or Rust"), ["Go", "Rust"]);
  assert.equal(score(analyze("Java", "Python or Java and SQL")), 50);
  assert.equal(score(analyze("Postgres", "Any relational database")), 100);
});
test("waivers and preference clauses are independent", () => {
  assert.equal(
    score(analyze("Python", "Python or Java. No Docker experience required.")),
    100,
  );
  assert.equal(
    score(analyze("React", "Must have React, TypeScript preferred")),
    67,
  );
  assert.equal(
    score(analyze("Python", "No Docker experience required, Python required")),
    100,
  );
});
test("minimum duration and evidence provenance", () => {
  assert.equal(score(analyze("1 year of Python", "3+ years of Python")), 0);
  assert.equal(
    score(analyze("Used Python for 4 years", "3+ years of Python")),
    100,
  );
  assert.equal(
    score(
      analyze(
        "Worked with a team of Java developers, writing documentation.",
        "Java",
      ),
    ),
    0,
  );
  assert.equal(
    evidenceKind("University coursework in SQL"),
    "Study or credential",
  );
  assert.equal(evidenceKind("Deployed an API"), "Applied in work");
});
test("market snapshot deduplicates repeated ids and omits raw descriptions", async () => {
  let stored;
  const db = {
    query: async (_, args) => {
      if (args) stored = JSON.parse(args[1]);
    },
  };
  const job = { title: "Software Engineer", id: "123", location: "Remote" };
  await collect(db, async (path) =>
    path.includes("&id=")
      ? { description: "Go or Rust" }
      : { jobs: [job, job] },
  );
  assert.equal(stored.length, 10);
  assert.ok(stored.every((j) => !j.description && j.skills.includes("Rust")));
});
test("scheduler rejects uncredentialed calls", async () => {
  const res = {
    setHeader() {},
    status(n) {
      this.code = n;
      return this;
    },
    end() {},
  };
  await market({ url: "/api/collect", method: "GET", headers: {} }, res);
  assert.equal(res.code, 403);
});
