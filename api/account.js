import { inbox, isOwner } from "../cloud/feedback.mjs";
import { career } from "../cloud/career.mjs";
import { createMailCheck } from "../cloud/mail.mjs";
import { betterAuth } from "better-auth";
import { fromNodeHeaders } from "better-auth/node";
import {
  db,
  options,
  origin,
  socialProviders,
  mailEnabled,
} from "../cloud/config.mjs";
import { z } from "zod";
const auth =
  process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET
    ? betterAuth(options)
    : null;
const skill = z
  .object({
    name: z.string().min(1).max(60),
    matched: z.boolean(),
    options: z.array(z.string().min(1).max(60)).max(40).optional(),
    years: z.number().int().min(1).max(99).optional(),
    weight: z.union([z.literal(1), z.literal(2)]),
  })
  .strict();
const report = z
  .object({
    id: z.string().uuid(),
    title: z.string().max(80),
    hours: z.number().int().min(1).max(40),
    skills: z.array(skill).max(250),
    roles: z
      .array(
        z.object({
          title: z.string().max(80),
          skills: z.array(skill).max(250),
        }),
      )
      .max(19),
    done: z.array(z.string().max(60)).max(250),
    levels: z.record(z.string().max(60), z.number().int().min(0).max(2)),
  })
  .strict();
const paths = new Map([
  ["login", "sign-in/email"],
  ["register", "sign-up/email"],
  ["logout", "sign-out"],
  ["social", "sign-in/social"],
  ["forgot", "request-password-reset"],
  ["reset", "reset-password"],
  ["resend", "send-verification-email"],
  ["verify", "verify-email"],
  ["delete-account", "delete-user"],
]);
export default makeHandler(
  auth,
  mailEnabled,
  socialProviders,
  createMailCheck(),
);
export function makeHandler(
  auth,
  mailEnabled,
  socialProviders,
  mailReady = async () => true,
) {
  return async function account(req, res) {
    res.setHeader("Cache-Control", "no-store");
    const send = (code, value) => {
      res.statusCode = code;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(value));
    };
    if (
      !auth &&
      !process.env.VERCEL &&
      req.method === "GET" &&
      ["list", "career"].includes(
        new URL(req.url, origin).searchParams.get("op"),
      )
    )
      return send(200, { localOnly: true, user: null });
    if (!auth)
      return send(503, {
        message: "Cloud storage is unavailable in this environment.",
      });
    try {
      const url = new URL(req.url, origin),
        op = url.searchParams.get("op");
      const callback =
        req.method === "GET" &&
        (url.pathname.match(/^\/api\/auth\/callback\/(google|github)$/)?.[1] ||
          url.searchParams.get("provider"));
      const headers = fromNodeHeaders(req.headers);
      if (
        req.method !== "GET" &&
        (req.method !== "POST" ||
          headers.get("origin") !== origin ||
          !headers.get("content-type")?.startsWith("application/json"))
      )
        return send(403, { message: "Invalid origin or content type." });
      if (
        req.method === "POST" &&
        Number(headers.get("content-length")) > 400000
      )
        return send(413, { message: "Report too large." });
      // Check the sender before account lookup, including for unknown addresses.
      if (
        req.method === "POST" &&
        mailEnabled &&
        ["register", "resend", "forgot"].includes(op) &&
        !(await mailReady())
      ) {
        return send(503, {
          code: "MAIL_UNAVAILABLE",
          message:
            "Email delivery is temporarily unavailable. Try again later or continue as a guest.",
        });
      }
      if (["forgot", "reset", "resend", "verify"].includes(op) && !mailEnabled)
        return send(503, { message: "Email service is not configured yet." });
      if (
        (paths.has(op) && req.method === "POST") ||
        (req.method === "GET" && ["github", "google"].includes(callback))
      ) {
        const target = new URL(
          "/api/auth/" + (callback ? "callback/" + callback : paths.get(op)),
          origin,
        );
        if (callback) {
          url.searchParams.delete("provider");
          target.search = url.search;
        }
        const form = req.body || {};
        let payload = form;
        if (op === "register")
          payload = {
            name: form.name,
            email: form.email,
            password: form.password,
          };
        if (op === "login")
          payload = { email: form.email, password: form.password };
        if (op === "forgot" || op === "resend") payload = { email: form.email };
        if (op === "reset")
          payload = { token: form.token, newPassword: form.newPassword };
        if (op === "social") {
          if (!Object.hasOwn(socialProviders, form.provider))
            return send(400, { message: "This provider is not configured." });
          payload = {
            provider: form.provider,
            callbackURL: origin + "/?dashboard=1",
            errorCallbackURL: origin + "/?dashboard=1&oauthError=1",
            disableRedirect: true,
          };
        }
        if (op === "verify") {
          if (typeof form.token !== "string" || form.token.length > 4096)
            return send(400, { message: "Invalid link." });
          target.searchParams.set("token", form.token);
        }
        const body =
          callback || op === "verify" ? undefined : JSON.stringify(payload);
        headers.delete("content-length");
        const reply = await auth.handler(
          new Request(target, {
            method: op === "verify" ? "GET" : req.method,
            headers,
            body,
          }),
        );
        res.statusCode = reply.status;
        for (const name of ["content-type", "location"])
          if (reply.headers.has(name))
            res.setHeader(name, reply.headers.get(name));
        const cookies = reply.headers.getSetCookie();
        if (cookies.length) res.setHeader("Set-Cookie", cookies);
        if (op === "register" && mailEnabled && reply.ok)
          return send(200, { verification: true });
        if (
          ["forgot", "resend"].includes(op) &&
          reply.status !== 429 &&
          z.string().email().safeParse(form.email).success
        )
          return send(200, { sent: true });
        if (!callback && reply.ok && op !== "social")
          return send(200, { ok: true });
        return res.end(await reply.text());
      }
      const session = await auth.api.getSession({ headers });
      if (op === "feedback-inbox") {
        if (req.method !== "GET" || !isOwner(session?.user))
          return send(403, { message: "Owner access required." });
        return send(200, await inbox(db));
      }
      if (op === "career") {
        if (!session)
          return req.method === "GET"
            ? send(200, { user: null })
            : send(401, { message: "Sign in to sync." });
        return await career(
          db,
          session.user.id,
          req.method === "POST" ? (req.body ?? null) : undefined,
          send,
        );
      }
      if (!session)
        return send(200, {
          providers: Object.keys(socialProviders),
          mailEnabled,
          user: null,
        });
      const owner = session.user.id;
      if (req.method === "POST") {
        if (op === "save") {
          const parsed = report.safeParse(req.body);
          if (!parsed.success)
            return send(400, { message: "Invalid report format." });
          const data = parsed.data;
          await db.query(
            "INSERT INTO rgm_reports(owner_id,id,body) VALUES ($1,$2,$3) ON CONFLICT(owner_id,id) DO UPDATE SET body=EXCLUDED.body,updated_at=now()",
            [owner, data.id, data],
          );
        } else if (
          op === "remove" &&
          z.string().uuid().safeParse(req.body?.id).success
        ) {
          await db.query(
            "DELETE FROM rgm_reports WHERE owner_id=$1 AND id=$2",
            [owner, req.body.id],
          );
        } else return send(400, { message: "Unknown operation." });
      }
      const { rows } = await db.query(
        "SELECT body,updated_at FROM rgm_reports WHERE owner_id=$1 ORDER BY updated_at DESC LIMIT 30",
        [owner],
      );
      return send(200, {
        user: session.user.email,
        verified: session.user.emailVerified,
        feedbackOwner: isOwner(session.user),
        mailEnabled,
        reports: rows.map((r) => r.body),
      });
    } catch {
      return send(500, { message: "Cloud request failed. Please retry." });
    }
  };
}
