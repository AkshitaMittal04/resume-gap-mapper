import { chromium } from "playwright";
import { app } from "../server.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
try {
  const origin =
    process.env.TEST_SITE || "http://127.0.0.1:" + server.address().port;
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.setDefaultTimeout(18000);
  p.on("pageerror", (e) => console.log("page error", e.message.slice(0, 130)));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 100));
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const mobile = async () => {
    await p.setViewportSize({ width: 360, height: 820 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "mobile overflow",
    );
  };
  const live = !!process.env.LIVE_FEEDS;
  if (!live) {
    await p.route("**/api/jobs?*", async (route) => {
      const params = new URL(route.request().url()).searchParams;
      const item = {
        title: "Software Engineer",
        location: "Bengaluru",
        id: "21",
        updated: "2026-01-02",
        url: "https://example.com/job",
      };
      await route.fulfill({
        json: params.has("id")
          ? { ...item, description: "Required skills: SQL, React, Docker, SQL" }
          : { jobs: [item] },
      });
    });
    await p.route("https://api.github.com/search/repositories**", (r) =>
      r.fulfill({
        json: {
          items: [
            {
              full_name: "demo/example",
              stargazers_count: 200,
              description: "Example",
            },
          ],
        },
      }),
    );
  }
  await p.goto(origin + "/?demo=1");
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    click("Download PDF"),
  ]);
  const task = getDocument({
    data: new Uint8Array(await readFile(await download.path())),
    useSystemFonts: true,
  });
  const pdf = await task.promise;
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    text += (await page.getTextContent()).items.map((t) => t.str).join(" ");
  }
  assert.match(text, /Frontend Engineer/);
  assert.match(text, /TypeScript/);
  assert.match(text, /74%/);
  assert.doesNotMatch(text, /Built accessible React dashboards/);
  console.log("PASS: PDF with selectable text,", pdf.numPages, "pages");
  await task.destroy();
  await click("Resume versions");
  await p
    .getByLabel("Revised resume text")
    .fill("I built a TypeScript dashboard with React and Playwright.");
  await click("Compare versions");
  await p.getByText(/New matches · 2/).waitFor();
  await mobile();
  await click("GitHub projects");
  await click("Find GitHub projects");
  await p
    .locator(".repo-result, .hub [role=status]:not(:empty)")
    .first()
    .waitFor();
  if (!live) assert.equal(await p.locator(".repo-result").count(), 1);
  console.log("GitHub examples", await p.locator(".repo-result").count());
  await click("Mark project built");
  await click("Mock interview");
  await click("Start mock interview");
  for (let i = 0; i < 3; i++) {
    await p
      .getByLabel("Interview response")
      .fill(
        "I built a parser because our team needed better validation. I tested 30 inputs.",
      );
    await click("Review my answer");
    if (i === 0) {
      let downloads = 0;
      await p.route("https://huggingface.co/**", async (route) => {
        downloads++;
        await route.abort();
      });
      await click("Revise answer");
      assert.match(
        await p.getByLabel("Interview response").inputValue(),
        /parser/,
      );
      await click("Review my answer");
      assert.equal(downloads, 0);
      await click("Check technical accuracy");
      await p.getByText(/Could not run the model/).waitFor();
      assert.ok(downloads > 0);
      await click("Get AI feedback");
      await p
        .getByText("Closest passage", { exact: true })
        .waitFor({ timeout: 60000 });
      await mobile();
    }
    if (i !== 2) await click("Next question");
  }
  await p.getByText("Interview complete").waitFor();
  await click("My progress");
  await p.getByText("First step").waitFor();
  assert.equal(await p.locator(".week-line .earned").count(), 1);
  await mobile();
  console.log("PASS: revision, projects, interview, activity");
  await p.setViewportSize({ width: 1280, height: 950 });
  await click("Market trends");
  await click("Analyze market");
  await p.locator(".demand-bar").first().waitFor({ timeout: 120000 });
  if (!live) assert.equal(await p.locator(".demand-bar").count(), 3);
  console.log("Market", await p.locator(".stats").innerText());
  if (process.env.SCREENSHOTS) await p.screenshot({ path: "docs/market.png" });
  await p.locator(".demand-bar").first().click();
  await mobile();
  await p.locator(".source-post summary").first().click();
  await p.getByRole("button", { name: "Track application" }).first().click();
  await p.getByLabel("Deadline").fill("2025-01-15");
  await click("Add application");
  await p.locator(".application").getByText(/Overdue/).waitFor();
  await click("Edit");
  await p
    .getByRole("combobox", { name: "Stage", exact: true })
    .selectOption("Interview");
  await click("Save changes");
  await mobile();
  await p.reload();
  await click("Career hub");
  await click("Applications");
  await p.locator(".application b").filter({ hasText: "Interview" }).waitFor();
  const stored = await p.evaluate(() => JSON.stringify(localStorage));
  assert.ok(
    !stored.includes("I built a parser") &&
      !stored.includes("I built a TypeScript"),
  );
  p.once("dialog", (d) => d.accept());
  await click("Delete");
  await p.getByText("Applications · 0").waitFor();
  console.log(
    "PASS: demand, filtering, deadlines, tracker persistence and deletion",
  );
  let saved = { owner: "synthetic", version: 0, apps: [], activity: [] };
  await p.route("**/api/account?op=career", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      assert.equal(body.version, saved.version);
      saved = { ...body, version: body.version + 1 };
    }
    await route.fulfill({ json: saved });
  });
  await p.reload();
  await click("Career hub");
  await click("Applications");
  await p.getByText("Synced to your account").waitFor();
  assert.equal(saved.activity.length, 0);
  p.once("dialog", (d) => d.accept());
  await click("Import guest data");
  await p.getByText("Synced to your account").waitFor();
  assert.ok(saved.activity.length > 0);
  await p.getByLabel("Company", { exact: true }).fill("Cloud fixture");
  await p.getByLabel("Role", { exact: true }).fill("Tester");
  await click("Add application");
  await p.getByText("Synced to your account").waitFor();
  assert.equal(saved.apps.length, 1);
  await p.reload();
  await click("Career hub");
  await click("Applications");
  await p
    .locator(".application")
    .filter({ hasText: "Cloud fixture" })
    .waitFor();
  assert.ok(
    !(await p.evaluate(() => JSON.stringify(localStorage))).includes(
      "Cloud fixture",
    ),
  );
  console.log("PASS: guest isolation, explicit import and account restore");
} finally {
  await browser.close();
  server.close();
}
