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
export function jobHandler(request = fetch) {
  return async function jobs(req, res) {
    const send = (code, body) => {
      res.statusCode = code;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(body));
    };
    if (req.method !== "GET") return send(405, { error: "Use GET." });
    const params = new URL(req.url, "https://localhost").searchParams;
    const company = params.get("company"),
      id = params.get("id");
    if (
      !company ||
      !Object.hasOwn(boards, company) ||
      (id !== null && !/^\d{1,15}$/.test(id))
    )
      return send(400, { error: "Choose a supported company and job." });
    try {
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
