import test from "node:test";
import assert from "node:assert/strict";
import { planHours } from "../src/insights.ts";
const roles = [
  {
    title: "API developer",
    skills: [
      { name: "SQL", weight: 2, matched: false },
      { name: "Git", weight: 2, matched: true },
      { name: "Docker", weight: 1, matched: false },
    ],
  },
  {
    title: "Cloud",
    skills: [
      { name: "SQL", weight: 1, matched: false },
      { name: "React", weight: 2, matched: false },
      { name: "Docker", weight: 1, matched: false },
    ],
  },
];
test("budget planner shares skills and charges each once", () => {
  const plan = planHours(roles, 4);
  assert.equal(plan.used, 4);
  assert.deepEqual(plan.names, ["Docker"]);
  assert.equal(plan.items[0].roles, 2);
  assert.equal(plan.gain, 22.5);
  assert.equal(planHours(roles, 2).used, 0);
  assert.equal(planHours(roles, 2, { Docker: 2 }).used, 2);
  assert.equal(planHours([], 10).gain, 0);
});
test("study budget agrees with exhaustive subset search", () => {
  const candidates = [
    ["SQL", 8],
    ["React", 8],
    ["Docker", 4],
  ];
  for (let hours = 0; hours <= 24; hours++) {
    let best = 0;
    for (let mask = 0; mask < 8; mask++) {
      const subset = candidates.filter((_, i) => mask & (1 << i));
      if (subset.reduce((a, s) => a + s[1], 0) > hours) continue;
      const gain = roles.reduce(
        (sum, role) =>
          sum +
          (50 *
            role.skills
              .filter((s) => subset.some(([name]) => s.name === name))
              .reduce((n, s) => n + s.weight, 0)) /
            role.skills.reduce((n, s) => n + s.weight, 0),
        0,
      );
      best = Math.max(best, gain);
    }
    const result = planHours(roles, hours);
    assert.ok(Math.abs(best - result.gain) < 1e-8);
    assert.ok(result.used <= hours);
  }
});
