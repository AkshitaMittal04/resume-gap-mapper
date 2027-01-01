import { test } from "node:test";
import assert from "node:assert/strict";
import { feedbackHandler, isOwner } from "../cloud/feedback.mjs";
import { analyze, evidencePassages } from "../src/engine.ts";
import { deservesReview } from "../src/relevance.ts";
const origin = "https://example.org";
const sample = {
  receipt: crypto.randomUUID(),
  rating: 4,
  area: "Skill analysis",
  topic: "Missed skill",
  comment: "Missing SQL",
};
function invoke(db, body, method = "POST", site = origin) {
  const res = {
    setHeader() {},
    status(n) {
      this.n = n;
      return this;
    },
    json(value) {
      return { code: this.n, value };
    },
  };
  return feedbackHandler(
    db,
    origin,
    "test-secret",
  )(
    {
      method,
      body,
      headers: {
        origin: site,
        "content-type": "application/json",
        "x-vercel-forwarded-for": "192.0.2.1",
      },
    },
    res,
  );
}
test("feedback limits fields and rejects cross-origin writes", async () => {
  for (const input of [
    { ...sample, rating: 0 },
    { ...sample, rating: 6 },
    { ...sample, comment: "x".repeat(601) },
    { ...sample, answer: "private" },
    { ...sample, receipt: "bad" },
  ])
    assert.equal((await invoke({}, input)).code, 400);
  assert.equal(
    (await invoke({}, sample, "POST", "https://other.example")).code,
    403,
  );
  assert.equal((await invoke({}, null, "GET")).code, 405);
});
test("feedback stores neither raw IP nor withdrawal key", async () => {
  const calls = [];
  const db = {
    query: async (sql, params) => {
      calls.push(params);
      return { rowCount: 1 };
    },
  };
  assert.deepEqual((await invoke(db, sample)).value, { saved: true });
  assert.deepEqual(
    (await invoke(db, { receipt: sample.receipt }, "DELETE")).value,
    { removed: true },
  );
  assert.equal(calls[0][0], calls[1][0]);
  assert.ok(
    !JSON.stringify(calls).includes(sample.receipt) &&
      !JSON.stringify(calls).includes("192.0.2.1"),
  );
});
test("daily cap and repeated submissions", async () => {
  assert.equal(
    (await invoke({ query: async () => ({ rowCount: 0 }) }, sample)).code,
    429,
  );
  assert.equal(
    (
      await invoke(
        {
          query: async (sql) => ({
            rowCount: Number(sql.startsWith("SELECT")),
          }),
        },
        sample,
      )
    ).code,
    200,
  );
});
test("owner inbox requires the matching verified email", () => {
  const owner = "owner@example.org";
  for (const u of [
    null,
    { email: owner, emailVerified: false },
    { email: "other@example.org", emailVerified: true },
  ])
    assert.equal(isOwner(u, owner), false);
  assert.ok(
    isOwner({ email: "Owner@example.org", emailVerified: true }, owner),
  );
});
test("do not mistake conference logistics for hands-on work", () => {
  const skills = analyze(
    "Booked travel for the Python conference, and built a database using SQL.",
    "Python and SQL",
  );
  assert.equal(skills.find((s) => s.name === "SQL").matched, true);
  assert.equal(skills.find((s) => s.name === "Python").matched, false);
  assert.deepEqual(evidencePassages("Purchased books about Linux."), []);
});
test("borderline suggestions need an action and a relevant cue", () => {
  assert.equal(deservesReview("Unit testing", "Jest and mocks", 0.23), false);
  assert.equal(
    deservesReview("Unit testing", "I mocked dependencies with Jest", 0.23),
    true,
  );
  assert.equal(
    deservesReview("Unit testing", "I mocked dependencies with Jest", 0.1),
    false,
  );
});

import { suspectClaim } from "../src/claims.ts";
test("technical checks distinguish claims from explicit corrections", () => {
  for (const [skill, text] of [
    ["MongoDB", "Multi-document writes are automatically atomic"],
    ["Node.js", "Async functions run on a new thread"],
    ["CSS", "The most specific selector always wins"],
    ["Kubernetes", "Readiness probes restart the container"],
    [
      "Machine learning",
      "I fit the scaler on the full dataset before splitting",
    ],
  ]) {
    assert.ok(suspectClaim(skill, text));
    assert.equal(suspectClaim(skill, "It is a myth that " + text), undefined);
  }
});
