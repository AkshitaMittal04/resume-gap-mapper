import { db } from "../cloud/config.mjs";
import { history, collect } from "../cloud/market.mjs";
export default async function market(req, res) {
  if (req.method !== "GET") return res.status(405).end();
  const run = new URL(req.url, "https://localhost").pathname === "/api/collect";
  res.setHeader("Cache-Control", "no-store");
  try {
    if (run) {
      const token = process.env.CRON_SECRET?.trim();
      if (!token || req.headers.authorization !== "Bearer " + token)
        return res.status(403).end();
      return res.json(await collect(db));
    }
    const days = await history(db);
    res.setHeader(
      "Cache-Control",
      "public, max-age=60, s-maxage=3600, stale-while-revalidate=300",
    );
    return res.json({ days });
  } catch (e) {
    console.error(
      JSON.stringify({
        event: "market-error",
        run,
        code: e.code || "unavailable",
      }),
    );
    return res
      .status(503)
      .json({ message: "Market history is temporarily unavailable." });
  }
}
