import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../server.mjs";
test("plan API", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const post = (body) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/plan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const skills = [{ name: "Python", matched: false, weight: 2 }];
  assert.equal((await post({ hours: 0, skills })).status, 400);
  assert.equal(
    (await post({ hours: 5, skills, resume: "private" })).status,
    400,
  );
  assert.equal(
    (await post({ hours: 5, skills: skills.concat(skills) })).status,
    400,
  );
  const result = await (await post({ hours: 4, skills })).json();
  assert.equal(result.steps[0].end, 2);
  assert.equal(result.coverage, 0);
  assert.equal(result.steps[0].guide, true);
  assert.match(result.steps[0].resource, /docs.python.org/);
  const custom = await (
    await post({
      hours: 4,
      skills: [{ name: "constructor", weight: 1, matched: false }],
    })
  ).json();
  assert.equal(custom.steps[0].effort, 4);
});
