import { chromium } from "playwright";
import { app } from "../server.mjs";
import assert from "node:assert/strict";
import AxeBuilder from "@axe-core/playwright";
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base =
  process.env.TEST_SITE || "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
let receipt;
const ctx = await browser.newContext({ viewport: { width: 360, height: 820 } });
const p = await ctx.newPage();
p.setDefaultTimeout(15000);
const click = (name) => p.getByRole("button", { name, exact: true }).click();
let requests = [];
try {
  const live = !!process.env.TEST_SITE;
  if (!live) {
    await p.route("**/api/feedback", (route) =>
      route.fulfill({
        json:
          route.request().method() === "DELETE"
            ? { removed: true }
            : { saved: true },
      }),
    );
  }
  p.on("request", (r) => {
    if (r.url() === base + "/api/feedback") {
      requests.push(r.postDataJSON());
      receipt = requests[0].receipt;
    }
  });
  await p.goto(base + "/?demo=1");
  await click("Rate this analysis");
  await click("4 out of 5");
  assert.equal(
    await p
      .getByRole("combobox", { name: "Feature", exact: true })
      .inputValue(),
    "Skill analysis",
  );
  await p
    .getByRole("combobox", { name: "Feedback type" })
    .selectOption("Incorrect match");
  await p
    .getByRole("textbox", { name: "Comment (optional)" })
    .fill("Synthetic smoke test. Withdraw immediately.");
  const dialog = p.getByRole("dialog");
  assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
  if (process.env.SHOTS) await p.screenshot({ path: "docs/feedback.png" });
  const result = await new AxeBuilder({ page: p })
    .include("dialog[open]")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    result.violations.map((x) => x.id),
    [],
  );
  await click("Submit feedback");
  await p.getByText("Thank you for your feedback").waitFor();
  assert.deepEqual(Object.keys(requests[0]).sort(), [
    "area",
    "comment",
    "rating",
    "receipt",
    "topic",
  ]);
  await click("Withdraw feedback");
  await p.getByText("Feedback removed").waitFor();
  assert.equal(requests[0].receipt, requests[1].receipt);
  receipt = undefined;
  await click("Done");
  if (live) {
    assert.equal(
      (await ctx.request.get(base + "/api/account?op=feedback-inbox")).status(),
      403,
    );
    assert.equal((await ctx.request.get(base + "/api/feedback")).status(), 405);
  } else {
    await p.route("**/api/account?op=list", (r) =>
      r.fulfill({
        json: {
          user: "demo@example.invalid",
          verified: true,
          feedbackOwner: true,
          reports: [],
        },
      }),
    );
    await p.route("**/api/account?op=feedback-inbox", (r) =>
      r.fulfill({
        json: {
          average: 4,
          count: 1,
          recent: [
            {
              created_at: new Date().toISOString(),
              area: "Skill analysis",
              topic: "Incorrect match",
              rating: 4,
              comment: "<em>Plain text</em>",
            },
          ],
        },
      }),
    );
    await p.goto(base + "/?dashboard=1");
    await p.getByText("Feedback inbox · owner only").click();
    await p.getByText("<em>Plain text</em>").waitFor();
    await p.getByLabel("Filter latest 100 responses").selectOption("Bug");
    assert.equal(await p.getByText("<em>Plain text</em>").count(), 0);
  }
  console.log(
    "PASS: mobile feedback, accessibility, minimized fields, withdrawal, " +
      (live ? "guest access denied" : "inbox filtering"),
  );
} finally {
  if (receipt && process.env.TEST_SITE)
    await ctx.request.delete(base + "/api/feedback", {
      headers: { Origin: base },
      data: { receipt },
    });
  await browser.close();
  server.close();
}
