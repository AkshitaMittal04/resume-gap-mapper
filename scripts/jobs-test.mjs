import { chromium } from "playwright";
import assert from "node:assert/strict";
import { app } from "../server.mjs";
const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
try {
  const p = await b.newPage({ viewport: { width: 375, height: 812 } });
  p.setDefaultTimeout(30000);
  const url =
    process.env.TEST_SITE || "http://127.0.0.1:" + server.address().port;
  await p.goto(url);
  await p.getByRole("button", { name: "Find jobs" }).click();
  await p.getByLabel("Search jobs").fill("engineer");
  await p.locator(".job-list button").first().click();
  await p.locator(".job-preview").waitFor();
  const title = await p.locator(".job-preview h3").innerText();
  assert.ok((await p.locator(".job-copy").innerText()).length > 100);
  assert.ok(
    await p
      .locator(".job-picker")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await p.getByRole("button", { name: "Use this job" }).click();
  assert.ok(
    (await p.getByLabel("Job description").inputValue()).includes(title),
  );
  await p.getByRole("button", { name: "Paste text" }).click();
  await p
    .getByLabel("Resume", { exact: true })
    .fill(
      "Software engineer with React, TypeScript, Python and SQL experience.",
    );
  await p.getByRole("button", { name: "Analyze skill gaps" }).click();
  await p.getByText("Weighted skill coverage").waitFor();
  await p.getByRole("button", { name: "Compare roles" }).click();
  await p.getByRole("button", { name: "+ Find another job" }).click();
  await p.getByLabel("Employer").selectOption("cloudflare");
  await p.getByLabel("Search jobs").fill("engineer");
  await p.locator(".job-list button").first().click();
  await p.getByRole("button", { name: "Add this job to comparison" }).click();
  await p.locator(".projection").nth(1).waitFor();
  assert.ok(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  console.log("PASS: second live job in the study budget planner");
  console.log(
    "PASS: mobile job search, preview, import and skill report for",
    title,
  );
} finally {
  await b.close();
  server.close();
}
