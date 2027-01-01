import { chromium } from "playwright";
import { app } from "../server.mjs";
import assert from "node:assert/strict";
import { resolve } from "node:path";
if (process.env.TEST_WEIGHTS)
  app.get("/test-weights", (_, res) => {
    res.set("Access-Control-Allow-Origin", "*");
    res.sendFile(resolve(process.env.TEST_WEIGHTS));
  });
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
try {
  const p = await browser.newPage();
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().split("?")[0].slice(0, 150));
  });
  p.on("requestfailed", (r) =>
    console.log(r.url().split("?")[0].slice(0, 100), r.failure()?.errorText),
  );
  const claim =
    "I use TypeScript interfaces to validate API responses because interfaces automatically check the JSON at runtime.";
  const leaked = [];
  p.on("request", (r) => {
    if (
      (r.postData() || "").includes(claim) ||
      decodeURIComponent(r.url()).includes(claim)
    )
      leaked.push(r.method());
  });
  await p.goto(
    (process.env.TEST_SITE || "http://127.0.0.1:" + server.address().port) +
      "/?demo=1&hub=interview",
  );
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  if (process.env.TEST_WEIGHTS)
    await p.route("**/onnx/model_quantized.onnx", (r) =>
      r.fulfill({
        status: 302,
        headers: {
          "access-control-allow-origin": "*",
          location:
            "http://127.0.0.1:" + server.address().port + "/test-weights",
        },
      }),
    );
  await p.locator(".mock select").selectOption("TypeScript");
  await click("Start mock interview");
  await p.getByLabel("Interview response").fill(claim);
  await click("Review my answer");
  assert.match(
    await p.getByTestId("claim-check").innerText(),
    /do not validate external data at runtime/i,
  );
  await click("Check technical accuracy");
  const status = p.locator(".technical [role=status]");
  for (let i = 0; i < 300; i++) {
    await p.waitForTimeout(3000);
    const value = await status.innerText();
    if (i % 5 === 0) console.log(value);
    if (!value || value.includes("Could not")) break;
  }
  assert.equal(await status.innerText(), "");
  const output = await p.getByTestId("generated-review").innerText();
  console.log(output);
  assert.match(output, /runtime|run time|compil/i);
  assert.match(
    output,
    /does not|doesn't|cannot|can't|do not|don't|erased|incorrect|not automatically/i,
  );
  assert.deepEqual(leaked, []);
} finally {
  await browser.close();
  server.close();
}
