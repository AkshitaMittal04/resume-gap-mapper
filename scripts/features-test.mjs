import { chromium } from "playwright";
import { app } from "../server.mjs";
import assert from "node:assert/strict";
const server = app.listen(0, "127.0.0.1");
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => console.error(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 280));
  });
  p.on("response", (r) => {
    if (r.status() >= 400)
      console.log("HTTP", r.status(), new URL(r.url()).pathname);
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(
    process.env.TEST_SITE || "http://127.0.0.1:" + server.address().port,
  );
  const home = p.url();
  for (const width of [320, 390, 768, 1024, 1400]) {
    await p.setViewportSize({ width, height: 900 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "home width " + width,
    );
  }
  const preview = await p.locator(".coverage-ring strong").innerText();
  await p.getByRole("link", { name: "Explore a sample report" }).click();
  await p.getByText("Sample report · Frontend Engineer").waitFor();
  assert.equal(await p.locator(".summary strong").innerText(), preview);
  await click("Build roadmap");
  await p.getByText("Interview practice").first().waitFor();
  assert.equal(
    await p.evaluate(() => localStorage.getItem("rgm-reports-v1")),
    null,
  );
  await p.goto(home);
  await p
    .getByLabel("Job file", { exact: true })
    .setInputFiles({
      name: "job.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "Platform Engineer with SQL, Python, Docker and Kubernetes",
      ),
    });
  await p.waitForFunction(() =>
    document.querySelector("#job-text").value.includes("Kubernetes"),
  );
  await click("Clear");
  await click("Try an example");
  await click("Analyze skill gaps");
  await click("Compare roles");
  await p
    .getByLabel("Additional job descriptions")
    .fill(
      "Cloud developer\nDocker, TypeScript, SQL\n---\nData analyst\nSQL, Python",
    );
  await click("+ Add to comparison");
  await p.locator("#effort").fill("16");
  await click("Show impact on each role ↓");
  await p.getByText(/Selected ·/).waitFor();
  await click("Optimize choices");
  await p.getByText(/Selected ·/).waitFor();
  if (process.env.SCREENSHOTS)
    await p.screenshot({ path: "docs/comparison.png", fullPage: true });
  await click("Skill tree & practice");
  await p.locator("fieldset:visible").first().getByRole("radio").first().check();
  await p.locator("fieldset:visible").last().getByRole("radio").first().check();
  await p.getByText(/\/2 ·/).waitFor();
  await p.getByText(/Code challenge/).click();
  for (const name of [
    "function rank(skills) {",
    "const gaps = skills.filter(s => !s.matched);",
    "gaps.sort((a, b) => b.demand - a.demand);",
    "return gaps.map(s => s.name);",
    "}",
  ])
    await click(name);
  await p.getByText(/Correct sequence/).waitFor();
  await p
    .getByPlaceholder("Describe your approach…")
    .fill(
      "I would test this implementation against repeated entries and compare runtime on long lists.",
    );
  await click("Evaluate answer");
  await p.getByText(/Follow-up:/).waitFor({ timeout: 90000 });
  await click("Evidence lab");
  await click("Find semantic matches");
  await p
    .getByText(/Compared up to|Model unavailable/)
    .waitFor({ timeout: 90000 });
  console.log(await p.getByRole("status").first().innerText());
  assert.ok(await p.getByText(/Compared up to/).count());
  if (process.env.CHECK_REPO) {
    await p
      .getByLabel("GitHub repository")
      .fill("AkshitaMittal04/resume-gap-mapper");
    await click("Inspect repository");
    await p.getByText(/manifests/).waitFor({ timeout: 45000 });
  }
  await p.setViewportSize({ width: 375, height: 812 });
  for (const tab of [
    "Skill report",
    "Skill tree & practice",
    "Compare roles",
    "Evidence lab",
  ]) {
    await click(tab);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      tab,
    );
  }
  await p.goto(
    process.env.TEST_SITE || "http://127.0.0.1:" + server.address().port,
  );
  await click("Paste text");
  await p
    .getByLabel("Resume", { exact: true })
    .fill(
      "No experience with Docker. Interested in learning SQL next year. Presented quarterly results to nontechnical teams.",
    );
  await p
    .getByLabel("Job description")
    .fill("Required skills: Docker, SQL, Communication");
  await click("Analyze skill gaps");
  await click("Evidence lab");
  await click("Find semantic matches");
  await p.getByText(/Compared up to/).waitFor({ timeout: 90000 });
  const suggestions = await p.locator("article b").allTextContents();
  assert.ok(
    suggestions.some((title) => title.startsWith("Communication ·")),
    JSON.stringify(suggestions),
  );
  assert.ok(!suggestions.some((title) => /^(Docker|SQL) ·/.test(title)));
  console.log(
    "PASS: real semantic suggestions retain evidence and exclude disclaimed and planned skills",
  );
  console.log(
    "PASS: comparison, graph, assessment, semantic inference, mobile layouts",
  );
} finally {
  await browser.close();
  server.close();
}
