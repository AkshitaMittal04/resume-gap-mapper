import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { emailOptions } from "../cloud/mail.mjs";
import { options, origin } from "../cloud/config.mjs";
import { makeHandler } from "../api/account.js";
import express from "express";
test("email verification, reset, session revocation and provider redirects", async (t) => {
  const outbox = [];
  const mail = emailOptions(
    origin,
    { sendMail: async (message) => outbox.push(message) },
    "test@example.com",
  );
  const social = Object.fromEntries(
    ["google", "github"].map((p) => [
      p,
      { clientId: "test-id", clientSecret: "test-secret" },
    ]),
  );
  const auth = betterAuth({
    ...options,
    database: memoryAdapter({
      user: [],
      verification: [],
      session: [],
      account: [],
    }),
    secret: randomBytes(48).toString("hex"),
    rateLimit: { enabled: false },
    socialProviders: social,
    emailVerification: mail.verification,
    emailAndPassword: { ...options.emailAndPassword, ...mail.password },
  });
  const app = express();
  app.use(express.json());
  app.all("/api/account", makeHandler(auth, true, social));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const send = async (op, body, source = origin) =>
    fetch(
      "http://127.0.0.1:" + server.address().port + "/api/account?op=" + op,
      {
        method: "POST",
        headers: { origin: source, "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    );
  const email = "reader@example.com",
    password = randomBytes(20).toString("hex"),
    newPassword = randomBytes(20).toString("hex");
  const token = (kind) =>
    new URLSearchParams(
      new URL(outbox.at(-1).text.split("\n\n")[1]).hash.slice(1),
    ).get(kind);
  assert.equal(
    (await send("register", { name: "Reader", email, password })).status,
    200,
  );
  assert.equal(outbox.length, 1);
  assert.equal((await send("login", { email, password })).status, 403);
  assert.equal((await send("resend", { email })).status, 200);
  assert.equal(outbox.length, 2);
  assert.equal((await send("verify", { token: token("verify") })).status, 200);
  const login = await send("login", { email, password });
  assert.equal(login.status, 200);
  const headers = new Headers({
    cookie: login.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; "),
  });
  assert.ok(await auth.api.getSession({ headers }));
  assert.equal(
    (await send("forgot", { email }, "https://wrong.example")).status,
    403,
  );
  const unknown = await send("forgot", { email: "unknown@example.com" });
  const forgot = await send("forgot", { email });
  assert.deepEqual(await unknown.json(), await forgot.json());
  assert.equal(outbox.length, 3);
  const reset = { newPassword, token: token("reset") };
  assert.equal((await send("reset", reset)).status, 200);
  assert.equal(await auth.api.getSession({ headers }), null);
  assert.ok(!(await send("reset", reset)).ok);
  assert.ok(!(await send("login", { email, password })).ok);
  assert.ok((await send("login", { email, password: newPassword })).ok);
  for (const provider of ["google", "github"]) {
    const reply = await send("social", { provider });
    assert.ok(reply.ok);
    const target = new URL((await reply.json()).url);
    assert.equal(
      target.hostname,
      provider === "google" ? "accounts.google.com" : "github.com",
    );
    assert.equal(
      target.searchParams.get("redirect_uri"),
      origin + "/api/auth/callback/" + provider,
    );
  }
});

test("mail readiness coalesces concurrent SMTP checks and caches failure", async () => {
  const { createMailCheck } = await import("../cloud/mail.mjs");
  let calls = 0;
  const check = createMailCheck({
    verify: async () => {
      calls++;
      throw new Error("Unavailable");
    },
  });
  assert.deepEqual(await Promise.all([check(), check()]), [false, false]);
  assert.equal(await check(), false);
  assert.equal(calls, 1);
  assert.equal(await createMailCheck({ verify: async () => true })(), true);
});
test("unavailable mail returns 503 before creating users or looking up recipients", async () => {
  let calls = 0;
  const handler = makeHandler(
    {
      handler: () => {
        calls++;
      },
    },
    true,
    {},
    async () => false,
  );
  for (const op of ["register", "resend", "forgot"]) {
    const response = {
      setHeader() {},
      end(data) {
        this.data = JSON.parse(data);
      },
    };
    await handler(
      {
        url: "/api/account?op=" + op,
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: { email: "example@example.com" },
      },
      response,
    );
    assert.equal(response.statusCode, 503);
    assert.equal(response.data.code, "MAIL_UNAVAILABLE");
  }
  assert.equal(calls, 0);
});
