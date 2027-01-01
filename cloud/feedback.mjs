import { z } from "zod";
import { createHash, createHmac } from "node:crypto";
export const feedbackSchema = `CREATE TABLE IF NOT EXISTS rgm_feedback(
 receipt char(64) PRIMARY KEY, rating smallint NOT NULL CHECK(rating BETWEEN 1 AND 5),
 area text NOT NULL, topic text NOT NULL, comment text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), bucket char(64) NOT NULL
)`;
export async function migrateFeedback(db) {
  await db.query(feedbackSchema);
  await db.query(
    "CREATE INDEX IF NOT EXISTS rgm_feedback_day ON rgm_feedback(created_at DESC)",
  );
  await db.query(
    "CREATE INDEX IF NOT EXISTS rgm_feedback_limit ON rgm_feedback(bucket)",
  );
}
const receipt = z.string().uuid();
const form = z
  .object({
    receipt,
    rating: z.number().int().min(1).max(5),
    area: z.enum([
      "Skill analysis",
      "Learning roadmap",
      "Mock interview",
      "Job market",
      "Career paths",
      "Account",
      "General",
    ]),
    topic: z.enum([
      "Helpful",
      "Incorrect match",
      "Missed skill",
      "Incorrect AI advice",
      "Bug",
      "Feature request",
      "Other",
    ]),
    comment: z.string().trim().max(600),
  })
  .strict();
const hash = (value) => createHash("sha256").update(value).digest("hex");
export function feedbackHandler(db, origin, secret) {
  return async function feedback(req, res) {
    res.setHeader("Cache-Control", "no-store");
    const send = (code, data) => res.status(code).json(data);
    if (!["POST", "DELETE"].includes(req.method))
      return send(405, { message: "Use POST or DELETE." });
    if (
      req.headers.origin !== origin ||
      !req.headers["content-type"]?.startsWith("application/json")
    )
      return send(403, {
        message: "Open the production site to share feedback.",
      });
    if (!secret)
      return send(503, {
        message: "Feedback is unavailable in this environment.",
      });
    const parsed = (
      req.method === "DELETE" ? z.object({ receipt }).strict() : form
    ).safeParse(req.body);
    if (!parsed.success)
      return send(400, { message: "Choose a rating and check the form." });
    const data = parsed.data;
    const id = hash(data.receipt);
    try {
      if (req.method === "DELETE") {
        await db.query("DELETE FROM rgm_feedback WHERE receipt=$1", [id]);
        return send(200, { removed: true });
      }
      const ip = String(
        req.headers["x-vercel-forwarded-for"] ||
          req.socket?.remoteAddress ||
          "local",
      ).split(",")[0];
      const key = createHmac("sha256", secret)
        .update("feedback/" + new Date().toISOString().slice(0, 10) + "/" + ip)
        .digest("hex");
      const result = await db.query(
        `INSERT INTO rgm_feedback(receipt,rating,area,topic,comment,bucket)
 SELECT $1,$2,$3,$4,$5,$6 WHERE (SELECT COUNT(*) FROM rgm_feedback WHERE bucket=$6)<12
 ON CONFLICT (receipt) DO NOTHING RETURNING rating`,
        [id, data.rating, data.area, data.topic, data.comment, key],
      );
      if (
        !result.rowCount &&
        !(await db.query("SELECT 1 FROM rgm_feedback WHERE receipt=$1", [id]))
          .rowCount
      )
        return send(429, {
          message: "Daily submission limit reached. Try again tomorrow.",
        });
      return send(200, { saved: true });
    } catch {
      console.error("Feedback storage unavailable");
      return send(503, {
        message: "Could not confirm this submission. Please retry.",
      });
    }
  };
}

export function isOwner(
  user,
  email = process.env.FEEDBACK_OWNER_EMAIL || process.env.GMAIL_USER,
) {
  return Boolean(
    email?.trim() &&
    user?.emailVerified === true &&
    user.email?.toLowerCase() === email.trim().toLowerCase(),
  );
}
export async function inbox(db) {
  const stats = await db.query(
    "SELECT count(*)::int AS count, round(avg(rating),2)::float AS average FROM rgm_feedback",
  );
  const recent = await db.query(
    "SELECT area,topic,rating,comment,created_at FROM rgm_feedback ORDER BY created_at DESC LIMIT 100",
  );
  return { ...stats.rows[0], recent: recent.rows };
}
