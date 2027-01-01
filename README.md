# Resume Gap Mapper

[Try the career simulator](https://resume-gap-mapper.vercel.app/?demo=1&hub=paths) · [Practice an interview](https://resume-gap-mapper.vercel.app/?demo=1&hub=interview) · [Explore market history](https://resume-gap-mapper.vercel.app/?hub=market) · [Core API specification](docs/openapi.yaml)

## Product feedback

[Share feedback](https://resume-gap-mapper.vercel.app/?feedback=1) or choose **Rate this analysis** beside Skill evidence. Guests can rate a feature, flag a missed or incorrect skill and leave a short private comment. A receipt permits withdrawal on the confirmation screen. Feedback never changes the matcher automatically.

The verified owner can open **Account → Feedback inbox** to review overall ratings and the latest 100 responses. Set FEEDBACK_OWNER_EMAIL privately or use the verified GMAIL_USER address. Run `npm run feedback` for aggregate counts or `npm run feedback -- --comments` in a private terminal with database access. Never commit feedback exports.

## A one-minute demo

1. Open the sample report and expand the weighted score to inspect individual requirements. Try a job requiring **Go or Rust**. Either language fills that slot. Explicit duration checks require a stated number of years in the same evidence passage. Alternatives and experience dates in complex prose can still require manual correction.
2. Move the study budget slider in Career paths. A 0/1 knapsack solver chooses skills that maximize total normalized coverage across six illustrative profiles. The scheduler orders selected gaps by prerequisites. Estimated practice time is a planning assumption. Live counts come from a separate sample.
3. Choose an interview difficulty and Lightweight mode. Try the JavaScript exercise or review your latest daily practice summary. The isolated QuickJS runtime runs in a worker with no browser bindings, an 8 MiB interpreter heap per case, a CPU interruption deadline and a worker timeout. Five public examples offer practice feedback, with no claim to certify competence.

![Study hours and projected coverage for different roles](docs/paths.png)

## System design

```mermaid
flowchart LR
  UI[React client] --> Local[OCR and models in browser]
  UI --> JS[QuickJS worker]
  UI --> Plan[Express planner]
  UI --> Jobs[Jobs API]
  Jobs --> Boards[Greenhouse, Lever, Ashby]
  UI --> Account[Better Auth and career API]
  Account --> PG[(Neon PostgreSQL)]
  Cron[Vercel daily scheduler] --> Collector[Snapshot collector]
  Collector --> Jobs
  Collector --> PG
  UI --> History[Cached history API]
  History --> PG
```

Vercel schedules `/api/collect` at 04:00 UTC with a private `CRON_SECRET`. Use a distinct random production secret when self-hosting. Run `node --env-file-if-exists=.env.local scripts/market.mjs` to collect once. Each UTC date has a single snapshot. Repeated collection preserves the larger sample. The job logs duration, failed boards and coverage without resume data. Inspect these logs and the latest date at `/api/history` for missing runs. Only employer metadata and detected skills are retained. The 7, 30 and 90 day views compare available endpoints, with no backfilled history. Counts reflect posting mentions and can change as boards enter or leave the sample.

Workspace writes require an authenticated account and matching version. On conflict, download a copy of unsaved changes before reloading the newer workspace. Reconcile edits manually. Code exercises and interview text are excluded from activity sync.

[Interactive sample report](https://resume-gap-mapper.vercel.app/?demo=1) · [Analyze your resume](https://resume-gap-mapper.vercel.app) · [Continuous integration](https://github.com/AkshitaMittal04/resume-gap-mapper/actions) · [Browser test](scripts/browser-test.mjs)

[![Test and build](https://github.com/AkshitaMittal04/resume-gap-mapper/actions/workflows/check.yml/badge.svg)](https://github.com/AkshitaMittal04/resume-gap-mapper/actions/workflows/check.yml)

Compare a resume with up to 20 jobs, investigate missing evidence and choose which skills to practice first. The browser handles OCR, semantic inference and repository inspection. Express builds schedules and Better Auth protects optional PostgreSQL snapshots.

[![Resume Gap Mapper showing a sample Frontend Engineer skill report and resume comparison form](docs/analyzer.png)](https://resume-gap-mapper.vercel.app/?demo=1)

## Career hub

[Explore the job market](https://resume-gap-mapper.vercel.app/?hub=market) or [start with a sample report](https://resume-gap-mapper.vercel.app/?demo=1).

![Career hub displaying skill frequencies for 30 engineering jobs at ten employers](docs/market.png)

1. **Market intelligence** — Choose a title, location and employer, then select **Analyze market**. The dashboard samples up to three recent matching postings per board across ten employers, or up to twelve from one board. Each posting contributes at most one count per skill. Click a skill to audit its sources. Mentions can include optional qualifications or company background. This sample cannot estimate the whole market.
2. **Application tracker** — Open a posting and choose **Track application** to manage its stage, notes and deadline, or **Use in analyzer** to compare it with a resume.
3. **GitHub projects** — Turn a skill gap into a build brief. Search public repositories for examples on demand. GitHub rate limits can affect results.
4. **Mock interview** — Rehearse three prompts. Choose **Get AI feedback** to run MiniLM on the device. The coach compares answer passages against the question, skill, decision rationale, validation and failure handling using normalized embeddings. It quotes the nearest passage and selects a follow-up from a practice rubric. Similarity thresholds are heuristics. They do not grade correctness.
5. **Resume versions** — Compare a revision with the same weighted requirements. Review newly supported skills and evidence lost during editing.
6. **Learning progress** — Check weekly activity and achievements. Weeks start on Monday. Guests store applications and activity in this browser. Signed-in users automatically save both to PostgreSQL and can explicitly import guest entries. Each save checks the session owner and the last loaded version to prevent stale writes. Reload to pick up changes from other devices. Roadmap snapshots still use manual sync.
7. **PDF report** — Select **Download PDF** from a report to export a readable summary and learning plan without including raw documents.

### Generative interview review

After submitting an answer, choose **Check technical accuracy** to run [Qwen2.5-0.5B-Instruct](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct) in a browser worker. The first request downloads about 520 MB of quantized model and tokenizer files from Hugging Face. Use a desktop browser with sufficient memory. Caching depends on available browser storage. No API key, billing account or model server is required.

The model receives the current answer, question, skill and a short reference when available. It generates a critique locally without executing code. Check its suggestions against documentation and tests. Use **Revise answer** to try again. The lighter MiniLM coach remains available independently.

For a real model smoke test after building, run `node scripts/generative-test.mjs`. It uses a synthetic TypeScript misconception and requires the full download. CI checks the no-download default, revision flow and recovery when model downloads fail.

Run `npm run test:browser` after building and installing Playwright Chromium. The career hub suite uses deterministic responses by default and reads the exported PDF back to check its contents. Set `LIVE_FEEDS=1` to exercise public sources.

## A one-minute walkthrough

Start with a question. **If I have 12 hours to study for three roles, which skills should I prioritize?**

1. Open the [sample report](https://resume-gap-mapper.vercel.app/?demo=1). Explain why seven matches out of eleven yield 74% weighted coverage. Required skills count twice.
2. Click **Compare roles**. The demo includes three example descriptions. Change the study budget from 12 hours to 8, then select **Show impact on each role**. The planner counts practice for a shared skill only once.
3. Click **Find another job** and import a real opening. Discuss how the new requirements change the recommendations. Projections never grant credit on the original resume.

## Explore the other tools

1. Open the [sample report](https://resume-gap-mapper.vercel.app/?demo=1) without an account. Expand a skill to inspect its source.
2. In **Evidence lab**, run MiniLM and inspect `AkshitaMittal04/resume-gap-mapper`. Follow a source link. Only confirm experience you can explain. Edit a bullet using a measured outcome.
3. In **Compare roles**, add two job descriptions or upload job files. Run **Optimize choices**. Toggle a skill to compare projected coverage against the original.
4. In **Skill tree & practice**, choose TypeScript, answer both questions, arrange the lines of a code challenge and rehearse a technical explanation. Rebuild the learning roadmap and change weekly availability. The challenge checks statement order without executing submitted code.
5. Under **Saved reports**, save progress locally or create an account and sync the current snapshot. Guest use requires no account.

## Import a current job

Choose **Find jobs**, select an employer, then filter openings by title or location. Preview the skills detected, check the employer's posting and choose **Use this job** to import editable text. A pasted description works for any other company.

The server reads six companies' public [Greenhouse Job Board API](https://developers.greenhouse.io/job-board.html) feeds plus Ashby boards for Linear, Notion and OpenAI and Lever postings for Palantir. It sends only the selected board and job ID upstream. Title and location filters run locally. The service caches results for up to ten minutes and may serve stale results briefly during refresh. Listings can close at any time. The app detects skills using its catalog and the words in the posting. The employer does not supply a verified list of required skills.

![Multi-role skill coverage simulator](docs/comparison.png)

## Choose skills for a study budget

In **Compare roles**, use **Find another job** or add descriptions from text and files. Set a study budget from 2 to 40 hours. Each missing skill costs one estimated practice block across all roles. The planner uses 0/1 knapsack dynamic programming to maximize the average weighted coverage gain across nonempty roles, with equal weight per role and no 90% cap. Unlike the separate skill-count optimizer, this objective is additive. [Tests](test/hours.mjs) check the results against exhaustive search on a small fixture. The projection leaves the evidence and original scores intact.

## Technical decisions

- **Matching.** The 172-skill alias catalog supplies deterministic matches. The optional [quantized MiniLM model](https://huggingface.co/Xenova/all-MiniLM-L6-v2) runs in the browser via Transformers.js and ONNX Runtime. It mean-pools normalized embeddings, compares up to 48 passages of 240 characters each and uses a default cosine threshold of 0.32. For five skills a concrete action plus a related technical cue can qualify a score of at least 0.18 for review. Related tools and semantic hints require confirmation. The model download is about 23 MB plus the runtime.
- **GitHub.** The browser requests one selected public repository tree and samples up to three manifests and three JS/TS files. Babel parses import declarations without executing code. Links point to the inspected commit. The user may encounter GitHub's public API rate limit. No private repository access is requested.
- **Optimization.** A greedy algorithm chooses the largest incremental increase in summed normalized coverage, capping each role at 90%. It stops at the skill budget or zero marginal gain. It is a heuristic, with no claim of globally optimal results. The projection is independent of actual matches.
- **Practice.** The interactive prerequisite tree and scheduler use the same graph. Two-question checks adjust next-plan hours by 1.5×, 1× or 0.5×. When a skill-specific quiz is unavailable, the UI labels a broader track check. Semantic interview feedback suggests follow-ups based on topic coverage, without grading factual correctness.

## Evaluation

### Skill review experiment

Measure whether an excerpt warrants human review for one skill with `npm run benchmark`, `npm run benchmark -- --reserve` and `npm run benchmark -- --challenge`. Each run compares keyword, alias, embedding-only and hybrid retrieval. The table reports the hybrid results.

| Synthetic set | Previous F1 | Current F1 | False positives | Misses |
|---|---:|---:|---:|---:|
| 240 templated development cases | [0.897](docs/benchmark-before.json) | [1.000](docs/benchmark.json) | 22 → 0 | 3 → 0 |
| 24 development challenges | [0.714](docs/reserve-before.json) | [0.960](docs/reserve.json) | 6 → 1 | 2 → 0 |
| 48 additional cases | [0.767](docs/challenge-before.json) | [0.958](docs/challenge.json) | 13 → 1 | 1 → 1 |

The first two sets informed changes to the rules. The 48 additional cases were written for this release before revising the matcher. They share themes with development data and are not independently labeled. Perfect results on repeated templates do not imply perfect accuracy. On the additional set, hybrid retrieval found 23 of 24 positives and suggested one of 24 negatives. These measurements do not evaluate hiring outcomes or generative interview advice. The MiniLM weights are unchanged.

### Earlier development checks

Run `npm run evaluate` after building. [The full 24-pair dataset and results](docs/evaluation.json) include ambiguous language and hard negatives. Labels indicate whether a phrase deserves skill review. These synthetic development examples are small and were used during tuning. They are not a held-out hiring benchmark.

| Candidate retrieval | Precision | Recall | F1 |
| --- | ---: | ---: | ---: |
| Alias rules with limited negation handling | 100% | 33.3% | 0.50 |
| Rules plus MiniLM review candidates | 100% | 100% | 1.000 |

The combined review workflow recovered eight additional positives. Filtering plans and explicit disclaimers before embedding removed two previous false suggestions on this same 24-pair development set. These results describe the included examples only. They do not predict performance on new resumes. A null cosine means the passage was excluded. Users still confirm suggestions. Timings cover rule-based comparisons only.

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
  F --> K[MiniLM and GitHub evidence]
  F --> L[Multi-role simulator]
  F -->|Explicit sync| M[Better Auth and Neon PostgreSQL]
```

PDF.js extracts native text first. Pages with fewer than 25 letters or digits are rendered one at a time with a maximum edge of 2,600 pixels. The app loads a same-origin Tesseract.js worker and English model on demand, then keeps the longer result for each page. This handles mixed documents without making every digital resume pay the OCR download cost.

1. React reads TXT, PDF (PDF.js) or DOCX (fflate and DOMParser) in the browser. Files are limited to 5 MB, PDFs to 25 pages and extracted text to 50,000 characters.
2. The TypeScript engine recognizes 172 canonical skills across seven tracks. Unicode-aware boundaries, aliases and section hints produce editable matches. Required skills carry two points, preferred skills one. A match on SQL alone against required SQL and preferred Python yields 2 / 3, rounded to 67%.
3. Express validates a reduced payload with Zod. The planner traverses known prerequisite edges before scheduling each missing skill, placing required gaps first where dependencies permit. It allocates eight hours per required gap and four per preferred gap. Twelve skills have tailored project briefs, guides and interview questions. Other skills use track assignments and a course search.
4. Saving stores the editable report title (initially the first line of the posting), classifications, schedule and completion state in localStorage. Original documents and evidence lines are excluded. Saved data is accessible to anyone using that browser profile. Delete reports from Saved reports.

## Run locally

Use Node.js 24.12+ and npm. Guest mode requires no API keys or database. Building downloads checksum-pinned model artifacts. A Dockerfile is also provided for the Node deployment.

```sh
npm ci
npm test
npm run build
npm start
```

Open http://localhost:3000. For hot reload, keep the server running and use `npm run dev` in a second terminal. Vite proxies API requests to port 3000.

### Optional cloud setup

For local development, `npm start` and `npm run migrate` load an optional, git-ignored `.env.local` file. Without account configuration, the local app supports browser-only reports. Use a separate development database for cloud tests.

Set server-only `DATABASE_URL` (PostgreSQL), `BETTER_AUTH_SECRET` (a random secret) and `APP_ORIGIN` (the exact public origin). Run `npm run migrate` on the intended database before enabling sign-in. The default origin is localhost:3000 locally and the production domain on Vercel. Use a separate origin and database for a fork. Never commit environment files.

Email and password accounts use session cookies. Optional social login requires provider applications with `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, and `GITHUB_CLIENT_SECRET` as applicable. Register callbacks at `/api/auth/callback/google` or `/api/auth/callback/github` under the configured origin. OAuth buttons only appear when the corresponding keys exist. Configure both `GMAIL_USER` and `GMAIL_APP_PASSWORD` to require verified email for password sign-in and enable password recovery. See the [provider setup and test guide](docs/auth-setup.md).

Cloud snapshots contain titles, skill names, weights, match flags, role comparisons, assessment levels, weekly hours and progress. Review titles before syncing because they default to the first line of a posting. Only the most recent 30 snapshots are displayed. Changes require a new explicit sync. Queries are scoped to the authenticated session. Run `node scripts/cloud-test.mjs` against a configured test environment for a two-account isolation check. It creates and removes synthetic accounts.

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
