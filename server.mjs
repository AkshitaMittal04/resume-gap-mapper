import express from "express";
import jobs from "./api/jobs.js";
import { practice } from "./src/practice.mjs";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { catalog, roadmap, score } from "./src/engine.ts";

export const app = express();
app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "worker-src": ["'self'", "blob:"],
        "connect-src": [
          "'self'",
          "https://api.github.com",
          "https://huggingface.co",
          "https://*.hf.co",
        ],
        "script-src": ["'self'", "'wasm-unsafe-eval'"],
      },
    },
  }),
);
app.get("/healthz", (_, res) => res.json({ status: "ok" }));
app.all(
  ["/api/account", "/api/auth/callback/:provider"],
  express.json({ limit: "400kb" }),
  async (req, res) => {
    const { default: account } = await import("./api/account.js");
    return account(req, res);
  },
);
app.use(
  "/api",
  rateLimit({ limit: 120, windowMs: 60000 }),
  express.json({ limit: "64kb" }),
);
app.all("/api/feedback", async (req, res) =>
  (await import("./api/feedback.js")).default(req, res),
);
app.get("/api/jobs", jobs);
app.get(["/api/history", "/api/collect"], async (req, res) => {
  if (!process.env.DATABASE_URL) return res.json({ days: [] });
  return (await import("./api/history.js")).default(req, res);
});
const input = z
  .object({
    hours: z.number().int().min(1).max(40),
    skills: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(60),
            matched: z.boolean(),
            level: z.number().int().min(0).max(2).optional(),
            weight: z.union([z.literal(1), z.literal(2)]),
          })
          .strict(),
      )
      .min(1)
      .max(250),
  })
  .strict();
app.post("/api/plan", (req, res) => {
  const result = input.safeParse(req.body);
  if (!result.success)
    return res.status(400).json({ error: "Invalid plan inputs" });
  const { skills, hours } = result.data;
  if (new Set(skills.map((s) => s.name.toLowerCase())).size !== skills.length)
    return res.status(400).json({ error: "Duplicate skills" });
  const enriched = skills.map((s) => ({
    ...catalog.find((x) => x.name === s.name),
    ...s,
  }));
  const steps = roadmap(enriched, hours).map(
    ({ name, start, end, effort, project }) => ({
      name,
      start,
      end,
      effort,
      project:
        practice.get(name)?.[0] ||
        project ||
        "Create a small demonstration and document two decisions, one limitation and a way to verify the result.",
      question:
        practice.get(name)?.[2] ||
        "What constraint shaped your solution, and how did you verify the outcome?",
      guide: practice.has(name),
      resource:
        practice.get(name)?.[1] ||
        "https://www.classcentral.com/search?q=" + encodeURIComponent(name),
    }),
  );
  res.set("Cache-Control", "no-store").json({ coverage: score(skills), steps });
});
app.use(express.static(import.meta.dirname + "/dist"));
app.use((err, req, res, next) =>
  res.status(err.status || 500).json({ error: "Request failed" }),
);
if (import.meta.main) app.listen(Number(process.env.PORT || 3000), "0.0.0.0");
