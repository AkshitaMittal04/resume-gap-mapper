import { Pool } from "pg";
export const origin =
  process.env.APP_ORIGIN ||
  (process.env.VERCEL
    ? "https://resume-gap-mapper.vercel.app"
    : "http://localhost:3000");
const connection = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL)
  : null;
if (
  connection &&
  (process.env.VERCEL || connection.hostname.endsWith(".neon.tech"))
) {
  connection.searchParams.set("sslmode", "verify-full");
}
export const db = new Pool({
  connectionString: connection?.href,
  max: 3,
  connectionTimeoutMillis: 12000,
  idleTimeoutMillis: 10000,
  allowExitOnIdle: true,
});
export const socialProviders = {};
for (const name of ["google", "github"]) {
  const clientId = process.env[name.toUpperCase() + "_CLIENT_ID"],
    clientSecret = process.env[name.toUpperCase() + "_CLIENT_SECRET"];
  if (clientId && clientSecret)
    socialProviders[name] = { clientId, clientSecret };
}
export const options = {
  database: db,
  appName: "Resume Gap Mapper",
  baseURL: origin,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [origin],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
  },
  socialProviders,
  session: { expiresIn: 604800 },
  account: { accountLinking: { enabled: false } },
  rateLimit: { enabled: true, window: 60, max: 40 },
  user: { deleteUser: { enabled: true } },
};
