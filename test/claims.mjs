import { test } from "node:test";
import assert from "node:assert/strict";
import { suspectClaim } from "../src/claims.ts";

test("flag specific misconceptions without treating corrections as mistakes", () => {
  for (const [skill, claim] of [
    ["TypeScript", "Interfaces automatically check JSON at runtime"],
    ["SQL", "Indexes always speed up writes"],
    ["Python", "Lists are immutable"],
    ["JavaScript", "Await blocks the entire event loop"],
    ["Docker", "Every container has its own kernel"],
  ]) {
    assert.equal(suspectClaim(skill, claim), claim);
    assert.equal(suspectClaim(skill, "It is false that " + claim), undefined);
    assert.equal(suspectClaim("Unknown", claim), undefined);
  }
});
