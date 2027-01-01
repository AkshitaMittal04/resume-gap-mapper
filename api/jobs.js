import { convert } from "html-to-text";
import { decodeHTML } from "entities";
import boards from "../src/boards.json" with { type: "json" };

export function jobText(html) {
  const source = /&lt;\/?(?:div|p|h[1-6]|ul|li|span|strong|br)\b/i.test(html)
    ? decodeHTML(html)
    : html;
  return convert(source, {
    wordwrap: false,
    selectors: [
      { selector: "a", options: { ignoreHref: true } },
      { selector: "img", format: "skip" },
      { selector: "script", format: "skip" },
      { selector: "style", format: "skip" },
      { selector: "ul", options: { itemPrefix: "• " } },
    ],
  })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
function summary(j) {
  return {
    id: String(j.id),
    title: j.title,
    location: j.location?.name || "Location unspecified",
    updated: j.updated_at,
    url: /^https:\/\//i.test(j.absolute_url) ? j.absolute_url : null,
  };
}
const ashby = new Set(["notion", "linear", "openai"]);
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
// Ashby and Lever return all descriptions in one feed. Coalesce parallel
// detail requests without keeping user search terms or resume data.
const cache = new Map();
async function external(company, request) {
  const lever = company === "palantir";
  const url = lever
    ? "https://api.lever.co/v0/postings/palantir?mode=json"
    : "https://api.ashbyhq.com/posting-api/job-board/" + company;
  const response = await request(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error();
  const data = await response.json();
  return (lever ? data : data.jobs)
    .filter((j) => j.isListed !== false && uuid.test(j.id))
    .map((j) => {
      const url = lever ? j.hostedUrl : j.jobUrl;
      const description = lever
        ? [
            j.descriptionPlain,
            ...(j.lists || []).map((l) => l.text + "\n" + jobText(l.content)),
            j.additionalPlain,
          ]
            .filter(Boolean)
            .join("\n")
        : j.descriptionPlain;
      return {
        id: j.id,
        title: lever ? j.text : j.title,
        location:
          (lever ? j.categories?.location : j.location) ||
          "Location unspecified",
        updated: new Date(lever ? j.createdAt : j.publishedAt).toISOString(),
        url: /^https:\/\//i.test(url) ? url : null,
        description: description?.trim().slice(0, 50000),
      };
    })
    .filter((j) => j.description && j.title)
    .sort((a, b) => b.updated.localeCompare(a.updated));
}
function feed(company, request) {
  if (request !== fetch) return external(company, request);
  const hit = cache.get(company);
  if (hit && hit.until > Date.now()) return hit.promise;
  const promise = external(company, request).catch((e) => {
    cache.delete(company);
    throw e;
  });
  cache.set(company, { until: Date.now() + 300000, promise });
  return promise;
}
export function jobHandler(request = fetch) {
  return async function jobs(req, res) {
    const start = Date.now();
    const send = (code, body) => {
      const ms = Date.now() - start;
      res.setHeader("Server-Timing", "jobs;dur=" + ms);
      if (code >= 500 || ms > 5000)
        console.warn(JSON.stringify({ event: "job-board", code, ms }));
      res.statusCode = code;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(body));
    };
    if (req.method !== "GET") return send(405, { error: "Use GET." });
    const params = new URL(req.url, "https://localhost").searchParams;
    const company = params.get("company"),
      id = params.get("id");
    const other = ashby.has(company) || company === "palantir";
    if (
      !company ||
      !Object.hasOwn(boards, company) ||
      (id !== null && !(other ? uuid : /^\d{1,15}$/).test(id))
    )
      return send(400, { error: "Choose a supported company and job." });
    try {
      if (other) {
        const rows = await feed(company, request);
        const job = id && rows.find((j) => j.id === id);
        if (id && !job)
          return send(404, { error: "This opening is no longer available." });
        res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300");
        return send(
          200,
          job || { jobs: rows.map(({ description, ...j }) => j) },
        );
      }
      const response = await request(
        "https://boards-api.greenhouse.io/v1/boards/" +
          company +
          "/jobs" +
          (id ? "/" + id : ""),
        { redirect: "error", signal: AbortSignal.timeout(12000) },
      );
      if (response.status === 404)
        return send(404, {
          error: "This opening is no longer available. Try another role.",
        });
      if (!response.ok) throw Error();
      const data = await response.json();
      let result;
      if (id) {
        if (String(data.id) !== id || !data.content) throw Error();
        const description = jobText(data.content);
        if (!description) throw Error();
        result = { ...summary(data), description };
      } else {
        result = {
          jobs: data.jobs
            .map(summary)
            .sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated)),
        };
      }
      res.setHeader(
        "Cache-Control",
        "public, max-age=60, s-maxage=600, stale-while-revalidate=300",
      );
      send(200, result);
    } catch {
      return send(502, {
        error:
          "The employer’s job board is unavailable. Try another company or paste the job description.",
      });
    }
  };
}
export default jobHandler();
