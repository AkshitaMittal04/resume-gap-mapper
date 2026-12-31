import { test } from "node:test";
import assert from "node:assert/strict";
import { jobHandler, jobText } from "../api/jobs.js";

async function call(query, request) {
  const response = {
    setHeader() {},
    end(json) {
      this.data = JSON.parse(json);
    },
  };
  await jobHandler(request)(
    { method: "GET", url: "/api/jobs?" + query },
    response,
  );
  return response;
}
test("job search is limited to the supported public boards and numeric IDs", async () => {
  let hits = 0;
  for (const query of [
    "company=constructor",
    "company=example.org",
    "company=stripe&id=../jobs",
    "company=stripe&id=",
  ]) {
    assert.equal(
      (
        await call(query, () => {
          hits++;
        })
      ).statusCode,
      400,
    );
  }
  assert.equal(hits, 0);
});
test("public job descriptions become readable inert text", async () => {
  assert.equal(
    jobText("&lt;p&gt;React &amp;amp; SQL&lt;/p&gt;"),
    "React & SQL",
  );
  const result = await call("company=figma&id=123", async (url) => {
    assert.equal(
      url,
      "https://boards-api.greenhouse.io/v1/boards/figma/jobs/123",
    );
    return Response.json({
      id: 123,
      title: "Engineer",
      content: "<p>Python</p><script>ignore()</script><p>Docker</p>",
      absolute_url: "javascript:ignore()",
    });
  });
  assert.equal(result.statusCode, 200);
  assert.equal(result.data.url, null);
  assert.match(result.data.description, /Python\s+Docker/);
});
test("job feed errors are recoverable and report closed postings", async () => {
  assert.equal(
    (
      await call(
        "company=stripe&id=7",
        async () => new Response(null, { status: 404 }),
      )
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await call("company=stripe", async () => {
        throw Error();
      })
    ).statusCode,
    502,
  );
});
