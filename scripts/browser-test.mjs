import { chromium } from "playwright";
import assert from "node:assert/strict";
import { app } from "../server.mjs";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
const server = app.listen(0, "127.0.0.1");
try {
  await new Promise((resolve) => server.once("listening", resolve));
  const url =
    process.env.TEST_SITE || "http://127.0.0.1:" + server.address().port;
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  const posted = [];
  page.on("request", (req) => {
    if (req.method() === "POST") posted.push(req.postData());
  });
  // Rasterize the first page to guarantee the PDF contains no text layer there.
  await page.setContent(
    '<canvas width="1400" height="800" style="width:680px"></canvas><p style="break-before:page">Experience building Docker services and REST APIs for retail customers.</p>',
  );
  await page.evaluate(() => {
    const ctx = document.querySelector("canvas").getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1400, 800);
    ctx.fillStyle = "black";
    ctx.font = "52px Arial";
    [
      "Taylor Example",
      "Software Developer",
      "Python and JavaScript",
      "SQL and React",
    ].forEach((s, i) => ctx.fillText(s, 60, 100 + 100 * i));
  });
  const buffer = await page.pdf();
  await page.goto(url);
  if (process.env.SCREENSHOTS) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "docs/analyzer.png", fullPage: true });
  }
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "mixed.pdf", mimeType: "application/pdf", buffer });
  await page
    .getByText(/OCR recovered|No text detected|Cannot read/)
    .waitFor({ timeout: 60000 });
  const output = await page
    .getByLabel("Resume", { exact: true })
    .inputValue({ timeout: 4000 });
  for (const word of ["Python", "React", "Docker"])
    assert.ok(output.includes(word), output);
  assert.equal(posted.length, 0);
  await page
    .getByLabel("Job description")
    .fill("Required: Python, Docker, Kubernetes");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Analyze skill gaps");
  await page.getByText("67%", { exact: true }).waitFor();
  if (process.env.SCREENSHOTS)
    await page.screenshot({ path: "docs/report.png", fullPage: true });
  await click("Build roadmap");
  await page.getByText("1. Kubernetes").waitFor();
  await page.getByText("Interview practice").waitFor();
  if (process.env.SCREENSHOTS)
    await page.screenshot({ path: "docs/roadmap.png", fullPage: true });
  assert.equal(posted.length, 1);
  assert.ok(!posted[0].includes("Taylor"));
  await click("Save report");
  await page.getByRole("checkbox").first().check();
  await page.reload();
  await click("Saved reports");
  await click("Required: Python, Docker, Kubernetes");
  await click("Learning roadmap");
  assert.ok(await page.getByRole("checkbox").first().isChecked());
  console.log(
    "PASS: scanned + digital PDF, coverage, API data minimization, roadmap and persistence",
  );
} finally {
  await browser.close();
  server.close();
}
