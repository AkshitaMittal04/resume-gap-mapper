import { db } from "../cloud/config.mjs";
import { migrateFeedback } from "../cloud/feedback.mjs";
if (!process.env.DATABASE_URL)
  throw Error("Set DATABASE_URL in your private environment");
try {
  if (process.argv.includes("--setup")) await migrateFeedback(db);
  const summary = await db.query(
    "SELECT area,topic,count(*) AS responses,round(avg(rating),2) AS stars FROM rgm_feedback GROUP BY area,topic ORDER BY responses DESC",
  );
  console.table(summary.rows);
  if (process.argv.includes("--comments")) {
    const result = await db.query(
      "SELECT created_at,area,rating,topic,comment FROM rgm_feedback WHERE comment<>'' ORDER BY created_at DESC LIMIT 50",
    );
    for (const row of result.rows) console.log(JSON.stringify(row));
  }
} finally {
  await db.end();
}
