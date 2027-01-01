import { z } from "zod";
const app = z
  .object({
    id: z.string().uuid(),
    company: z.string().trim().min(1).max(100),
    role: z.string().trim().min(1).max(180),
    stage: z.enum(["Interested", "Applied", "Interview", "Offer", "Closed"]),
    deadline: z.union([z.literal(""), z.string().date()]),
    notes: z.string().max(300),
    url: z.union([
      z.literal(""),
      z
        .string()
        .url()
        .max(2000)
        .regex(/^https?:\/\//i),
    ]),
  })
  .strict();
export const workspace = z
  .object({
    owner: z.string().min(1).max(255),
    version: z.number().int().nonnegative(),
    apps: z.array(app).max(500),
    activity: z
      .array(
        z
          .object({
            summary: z.string().max(150).optional(),
            kind: z.string().min(1).max(60),
            skill: z.string().max(100),
            date: z.string().date(),
          })
          .strict(),
      )
      .max(3000),
  })
  .strict();
export const schema =
  'CREATE TABLE IF NOT EXISTS rgm_career(owner_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE, version integer NOT NULL, body jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())';
let init;
export async function career(db, owner, body, send) {
  const parsed = body === undefined ? null : workspace.safeParse(body);
  if (parsed && (!parsed.success || parsed.data.owner !== owner))
    return send(400, {
      message:
        "Invalid workspace or account changed. Reload to check your account.",
    });
  await (init ??= db.query(schema).catch((e) => {
    init = undefined;
    throw e;
  }));
  if (!parsed) {
    const { rows } = await db.query(
      "SELECT body,version FROM rgm_career WHERE owner_id=$1",
      [owner],
    );
    return send(200, {
      owner,
      version: rows[0]?.version || 0,
      ...(rows[0]?.body || { apps: [], activity: [] }),
    });
  }
  const { apps, activity, version } = parsed.data;
  const result =
    version === 0
      ? await db.query(
          "INSERT INTO rgm_career(owner_id,version,body) VALUES ($1,1,$2) ON CONFLICT DO NOTHING RETURNING version",
          [owner, { apps, activity }],
        )
      : await db.query(
          "UPDATE rgm_career SET body=$2,version=version+1,updated_at=now() WHERE owner_id=$1 AND version=$3 RETURNING version",
          [owner, { apps, activity }, version],
        );
  return result.rowCount
    ? send(200, { version: result.rows[0].version })
    : send(409, {
        message:
          "Another device updated this workspace. Reload to see the saved version.",
      });
}
