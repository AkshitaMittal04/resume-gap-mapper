import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { app } from "../server.mjs";
const production = process.env.TEST_SITE;
const port = 3215;
const origin = production || "http://localhost:" + port;
process.env.APP_ORIGIN = origin;
if (!production)
  process.env.BETTER_AUTH_SECRET = randomBytes(48).toString("base64url");
const server = production ? null : app.listen(port, "127.0.0.1");
const accounts = [];
async function call(op, user, body) {
  const r = await fetch(origin + "/api/account?op=" + op, {
    method: body ? "POST" : "GET",
    headers: {
      origin,
      "content-type": "application/json",
      cookie: user?.cookie || "",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok)
    throw Error(
      op + " failed: " + r.status + " " + (await r.text()).slice(0, 130),
    );
  if (user && op === "register")
    user.cookie = r.headers
      .getSetCookie()
      .map((x) => x.split(";")[0])
      .join("; ");
  return r.json();
}
try {
  if ((await call("list")).mailEnabled)
    throw Error("Cloud signup test requires an isolated environment with mail disabled.");
  const data = {
    id: randomUUID(),
    title: "Test role",
    hours: 4,
    skills: [{ name: "SQL", weight: 1, matched: false }],
    roles: [],
    levels: {},
    done: [],
  };
  for (let i = 0; i < 2; i++) {
    const user = {
      email: "rgm-" + randomUUID() + "@example.com",
      password: randomBytes(24).toString("hex"),
    };
    await call("register", user, {
      name: "Synthetic Tester",
      email: user.email,
      password: user.password,
    });
    accounts.push(user);
    assert.equal((await call("list", user)).user, user.email);
  }
  const [a, b] = accounts;
  assert.equal((await call("save", a, data)).reports.length, 1);
  assert.equal((await call("list", b)).reports.length, 0);
  await call("remove", b, { id: data.id });
  assert.equal((await call("list", a)).reports.length, 1);
  assert.equal((await call("remove", a, { id: data.id })).reports.length, 0);
  assert.equal((await call("list")).user, null);
  console.log(
    "PASS: sign-up, session, snapshot, cross-account isolation, delete, guest",
  );
} finally {
  for (const a of accounts)
    await call("delete-account", a, { password: a.password });
  server?.close();
}
