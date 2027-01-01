import jobs from "../api/jobs.js";
import boards from "../src/boards.json" with { type: "json" };
import { mentions } from "../src/engine.ts";
export const marketSchema =
  "CREATE TABLE IF NOT EXISTS rgm_daily(day date PRIMARY KEY, posts jsonb NOT NULL, collected timestamptz DEFAULT now())";
async function read(path) {
  let data;
  await jobs(
    { method: "GET", url: "/api/jobs?company=" + path },
    {
      setHeader() {},
      end(body) {
        data = JSON.parse(body);
      },
    },
  );
  if (!data || data.error) throw Error("board unavailable");
  return data;
}
export async function collect(db, get = read) {
  const start = Date.now(),
    date = new Date().toISOString().slice(0, 10);
  const posts = [],
    failed = [];
  const queue = Object.keys(boards);
  async function worker() {
    while (queue.length) {
      const key = queue.shift();
      try {
        const { jobs } = await get(key);
        const selected = [
          ...new Map(
            jobs.filter((j) => /engineer/i.test(j.title)).map((j) => [j.id, j]),
          ).values(),
        ].slice(0, 3);
        await Promise.all(
          selected.map(async (j) => {
            try {
              const item = await get(key + "&id=" + j.id);
              posts.push({
                company: boards[key],
                id: j.id,
                title: j.title,
                location: j.location,
                skills: mentions(
                  j.title + "\n" + item.description.slice(0, 49000),
                ),
              });
            } catch {
              failed.push(key);
            }
          }),
        );
      } catch {
        failed.push(key);
      }
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (!posts.length) throw Error("Empty snapshot");
  await db.query(marketSchema);
  await db.query(
    "INSERT INTO rgm_daily(day,posts) VALUES ($1,$2::jsonb) ON CONFLICT(day) DO UPDATE SET posts=excluded.posts,collected=now() WHERE jsonb_array_length(rgm_daily.posts)<=jsonb_array_length(excluded.posts)",
    [date, JSON.stringify(posts)],
  );
  const stats = {
    date,
    count: posts.length,
    companies: new Set(posts.map((p) => p.company)).size,
    failed: [...new Set(failed)],
    elapsedMs: Date.now() - start,
  };
  console.log(JSON.stringify({ event: "daily-market", ...stats }));
  return stats;
}
export async function history(db) {
  const result = await db.query(
    "SELECT to_char(day,'YYYY-MM-DD') as day,posts FROM rgm_daily WHERE day >= (now() at time zone 'UTC')::date - 90 ORDER BY day DESC",
  );
  return result.rows;
}
