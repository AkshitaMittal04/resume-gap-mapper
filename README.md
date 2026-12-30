# Resume Gap Mapper

[Live demo](https://resume-gap-mapper.vercel.app) · [Continuous integration](https://github.com/AkshitaMittal04/resume-gap-mapper/actions) · [Browser test](scripts/browser-test.mjs)

[![Test and build](https://github.com/AkshitaMittal04/resume-gap-mapper/actions/workflows/check.yml/badge.svg)](https://github.com/AkshitaMittal04/resume-gap-mapper/actions/workflows/check.yml)

Compare a resume to a job posting, inspect the evidence for every detected skill and turn missing requirements into a weekly practice plan.

| Review coverage | Practice the missing skills |
| --- | --- |
| ![Skill coverage and evidence](docs/report.png) | ![Weekly plan and interview question](docs/roadmap.png) |

## Try the example

Choose **Try an example → Analyze skill gaps**. The sample frontend engineer has experience with React and Jest but lacks TypeScript. Open a skill to inspect the source text. Correct any classifications, build the roadmap, change your hours per week and save the report. Reload and open Saved reports to resume.

## How it works

```mermaid
flowchart LR
  A[PDF / DOCX / TXT] --> B[Browser parser]
  B -->|Sparse PDF page| C[Local OCR worker]
  C --> D[Editable text]
  B --> D
  D --> E[Skill matcher]
  J[Job description] --> E
  E --> F[Report and evidence]
  F -->|Skill names, priority, match flag, weekly hours| G[Express planning API]
  G --> H[Weekly roadmap]
  H -->|Optional save| I[Browser storage]
```

PDF.js extracts native text first. Pages with fewer than 25 letters or digits are rendered one at a time with a maximum edge of 2,600 pixels. The app loads a same-origin Tesseract.js worker and English model on demand, then keeps the longer result for each page. This handles mixed documents without making every digital resume pay the OCR download cost.

1. React reads TXT, PDF (PDF.js) or DOCX (fflate and DOMParser) in the browser. Files are limited to 5 MB, PDFs to 25 pages and extracted text to 50,000 characters.
2. The TypeScript engine recognizes 172 canonical skills across seven tracks. Unicode-aware boundaries, aliases and section hints produce editable matches. Required skills carry two points, preferred skills one. A match on SQL alone against required SQL and preferred Python yields 2 / 3, rounded to 67%.
3. Express validates a reduced payload with Zod. The planner traverses known prerequisite edges before scheduling each missing skill, placing required gaps first where dependencies permit. It allocates eight hours per required gap and four per preferred gap. Twelve skills have tailored project briefs, guides and interview questions. Other skills use track assignments and a course search.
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

The Vercel GitHub integration deploys pushes to `main` to the [production site](https://resume-gap-mapper.vercel.app). GitHub Actions runs independently. To smoke-test the published app, set `TEST_SITE` to the production URL before running the browser test. The test uses an isolated, temporary browser context.

| Scenario | Expected behavior |
| --- | --- |
| Image-only first page and digital second page | OCR recovers Python and React while native extraction retains Docker |
| Python and Docker present, Kubernetes missing, all required | 67% weighted coverage and one Kubernetes milestone |
| Docker and Kubernetes both missing | Docker comes first even when classified as preferred |
| Raw resume submitted to the API | The server rejects the payload with HTTP 400 |
| Saved report reopened after refresh | Completion state survives without storing original evidence lines |

GitHub Actions runs the Node tests, production build and Chromium regression on pushes and pull requests. Run `npx playwright install chromium` and `node scripts/browser-test.mjs` after building. The test creates an image-only page followed by native PDF text, checks extraction from both pages, verifies coverage and the API payload, and reloads a saved milestone. All test data is synthetic.

Vercel builds the Vite frontend and exposes Express through `api/plan.js`. The build copies OCR assets from locked npm packages. The function configuration includes the shared TypeScript engine. For a separate Node deployment, run `npm start` after building and check `/healthz`.

## Scope

Keyword coverage cannot verify proficiency, infer years of experience or reliably interpret negation. Review ambiguous matches and add unrecognized requirements manually. OCR targets upright English scans and can misread low-resolution text or complex layouts. Review extracted text before scoring. Practice hours are estimates. Clearing browser storage removes saved reports.
