import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { app } from "../server.mjs";
import assert from "node:assert/strict";
const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const site =
  process.env.TEST_SITE || "http://127.0.0.1:" + server.address().port;
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
try {
  const ctx = await b.newContext(),
    p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => console.log(e.message.slice(0, 160)));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const checks = [];
  async function audit() {
    const data = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    console.log(
      "axe",
      p.url(),
      data.violations.map((x) => [x.id, x.nodes[0].target, x.nodes.length]),
    );
    checks.push(...data.violations.filter((x) => x.impact === "critical"));
  }
  await p.goto(site + "/?demo=1&hub=paths");
  await p.getByText("Career path simulator").waitFor();
  assert.equal(await p.locator(".path-row").count(), 6);
  await p.getByRole("slider").first().fill("40");
  await audit();
  await click("Mock interview");
  await p.locator(".mock select").first().selectOption("TypeScript");
  await p.locator(".mock summary").first().click();
  const code = p.getByLabel("JavaScript solution");
  await code.fill("function unique(items){return [...new Set(items)]}");
  await click("Run tests");
  await p.getByText(/5\/5 tests passed/).waitFor();
  await code.fill("function unique(){while(true){}}");
  await click("Run tests");
  await p.getByText(/0\/5 tests passed/).waitFor();
  await p.locator(".mock select").last().selectOption("Advanced");
  await p.getByLabel(/Lightweight mode/).check();
  await click("Start mock interview");
  await p.getByText(/tenfold growth/).waitFor();
  await p
    .getByLabel("Interview response")
    .fill("Interfaces automatically check JSON at runtime.");
  await click("Review my answer");
  assert.equal(await p.getByText("Get AI feedback").count(), 0);
  await click("Next question");
  await p.getByText(/disprove your claim/).waitFor();
  console.log(
    "PASS: simulator, isolated coding, timeout, adaptive lightweight interview",
  );
  await p.goto(site + "/?hub=market");
  if (process.env.TEST_SITE)
    await p.getByText("Daily engineering snapshot").waitFor();
  await audit();
  await p.goto(site);
  await audit();
  for (const [cv, jd, expected] of [
    [
      "Developed a billing service in Go.",
      "Backend developer. Required: Go or Rust.",
      "100%",
    ],
    [
      "Developed a web API in Python.",
      "Required: Python or Java. No Docker experience required.",
      "100%",
    ],
    [
      "Worked with a team of Java developers, writing documentation.",
      "Required: Java programming experience.",
      "0%",
    ],
  ]) {
    await p.goto(site);
    await click("Paste text");
    await p.getByLabel("Resume", { exact: true }).fill(cv);
    await p.getByLabel("Job description").fill(jd);
    await click("Analyze skill gaps");
    assert.equal(await p.locator(".summary strong").innerText(), expected);
  }
  await audit();
  assert.equal(checks.length, 0);
  console.log(
    "PASS: three production regressions and accessibility smoke checks",
  );
} finally {
  await b.close();
  server.close();
}
