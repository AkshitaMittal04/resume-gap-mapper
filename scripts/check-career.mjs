import assert from "node:assert/strict";
import { db } from "../cloud/config.mjs";
import { career, schema } from "../cloud/career.mjs";
if (!process.env.DATABASE_URL) throw Error("Database unavailable");
const client = await db.connect();
try {
  await client.query(schema);
  await client.query("BEGIN");
  const owner = crypto.randomUUID(),
    other = crypto.randomUUID();
  for (const id of [owner, other])
    await client.query(
      'INSERT INTO "user"(id,name,email,"emailVerified","createdAt","updatedAt") VALUES ($1,$2,$3,false,now(),now())',
      [id, "Workspace fixture", id + "@example.invalid"],
    );
  const call = (id, body) =>
    career(client, id, body, (status, data) => ({ status, data }));
  const body = {
    owner,
    version: 0,
    apps: [
      {
        id: crypto.randomUUID(),
        company: "Example",
        role: "Developer",
        stage: "Applied",
        notes: "Review exercises",
        deadline: "2027-01-01",
        url: "",
      },
    ],
    activity: [{ kind: "Milestone", skill: "SQL", date: "2026-01-01" }],
  };
  assert.equal((await call(owner, body)).status, 200);
  assert.deepEqual((await call(owner)).data, { ...body, version: 1 });
  assert.equal((await call(other)).data.apps.length, 0);
  assert.equal((await call(other, body)).status, 400);
  assert.equal((await call(owner, body)).status, 409);
  assert.equal(
    (await call(owner, { ...body, version: 1, apps: [], activity: [] })).data
      .version,
    2,
  );
  assert.equal((await call(owner)).data.activity.length, 0);
  console.log(
    "PASS: Postgres create, read, isolation, conflict detection and clearing.",
  );
} finally {
  await client.query("ROLLBACK");
  client.release();
  await db.end();
}
