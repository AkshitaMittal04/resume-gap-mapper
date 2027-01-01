import { db } from "../cloud/config.mjs";
import { collect, history } from "../cloud/market.mjs";
try {
  if (!process.env.DATABASE_URL) throw Error("Missing DATABASE_URL");
  await collect(db);
  const rows = await history(db);
  console.log(
    "Verified snapshot days",
    rows.length,
    "latest postings",
    rows[0].posts.length,
  );
} finally {
  await db.end();
}
