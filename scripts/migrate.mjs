import { migrateFeedback } from "../cloud/feedback.mjs";
import { marketSchema } from "../cloud/market.mjs";
import { schema } from "../cloud/career.mjs";
import { getMigrations } from "better-auth/db/migration";
import { db, options } from "../cloud/config.mjs";
if (!process.env.DATABASE_URL) throw Error("Provide DATABASE_URL");
try {
  const migration = await getMigrations(options);
  await migration.runMigrations();
  await db.query(
    'CREATE TABLE IF NOT EXISTS rgm_reports(owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, id uuid NOT NULL, body jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,id))',
  );
  await db.query(
    "CREATE INDEX IF NOT EXISTS rgm_recent ON rgm_reports(owner_id,updated_at DESC)",
  );
  await db.query(schema);
  await db.query(marketSchema);
  await migrateFeedback(db);
  console.log(
    "Verified tables:",
    (
      await db.query(
        "select table_name from information_schema.tables where table_schema='public' order by table_name",
      )
    ).rows.map((r) => r.table_name),
  );
} finally {
  await db.end();
}
