# Resume Gap Mapper

Compare a resume to a job posting, inspect the evidence for every detected skill and turn missing requirements into a weekly practice plan.

![Resume Gap Mapper analyzer](docs/analyzer.png)

## Try the example

Choose **Try an example → Analyze skill gaps**. The sample frontend engineer has experience with React and Jest but lacks TypeScript. Open a skill to inspect the source text. Correct any classifications, build the roadmap, change your hours per week and save the report. Reload and open Saved reports to resume.

## How it works

1. React reads TXT, PDF (PDF.js) or DOCX (fflate and DOMParser) in the browser. Files are limited to 5 MB, PDFs to 25 pages and extracted text to 50,000 characters.
2. The TypeScript engine recognizes 172 canonical skills across seven tracks. Unicode-aware boundaries, aliases and section hints produce editable matches. Required skills carry two points, preferred skills one. A match on SQL alone against required SQL and preferred Python yields 2 / 3, rounded to 67%.
3. Express validates a reduced payload with Zod. The planner traverses known prerequisite edges before scheduling each missing skill, placing required gaps first where dependencies permit. It allocates eight hours per required gap and four per preferred gap. Each milestone includes a track assignment and course search.
4. Saving stores the editable report title (initially the first line of the posting), classifications, schedule and completion state in localStorage. Original documents and evidence lines are excluded. Saved data is accessible to anyone using that browser profile. Delete reports from Saved reports.

## Run locally

Use Node.js 24.12+ and npm. No API keys or database required.

```sh
npm ci
npm test
npm run build
npm start
```

Open http://localhost:3000. For hot reload, keep the server running and use `npm run dev` in a second terminal. Vite proxies API requests to port 3000.

## HTTP API

`GET /healthz` returns service readiness. `POST /api/plan` accepts JSON like the following.

```json
{
  "hours": 6,
  "skills": [
    {"name":"SQL","matched":true,"weight":2},
    {"name":"Python","matched":false,"weight":1}
  ]
}
```

Returns coverage and ordered steps with start and end weeks, estimated hours, assignment and resource link. Accepts 1–40 weekly hours and up to 250 unique skills. Unexpected fields are rejected. Requests are limited to 64 KB and 120 per minute per client IP. The service expects one trusted proxy in production.

## Verification and deployment

GitHub Actions runs the Node test suite and production build on pushes and pull requests. The tests cover boundaries, aliases, weighting, prerequisite order, request validation and empty results. Deploy as a Render Node web service with `npm ci && npm test && npm run build`, start with `npm start` and use `/healthz` for health checks.

## Scope

This is an explainable keyword comparison. It cannot verify proficiency, infer years of experience or reliably interpret negation. Review ambiguous matches and add unrecognized requirements manually. Scanned PDFs need text extraction elsewhere. The roadmap estimates practice time, not time to mastery. Reports stay on one browser and clearing site data removes them.
