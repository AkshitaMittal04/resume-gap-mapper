import { incidental } from "./relevance.ts";
// Each row defines a practice track. Aliases share one canonical skill.
const tracks = [
  [
    "Frontend",
    "Build an accessible job search screen with filters, loading and error states. Test keyboard navigation and a narrow viewport.",
    "HTML|HTML5,CSS|CSS3,JavaScript|JS|ECMAScript,TypeScript|TS,React|React.js|ReactJS,Next.js|NextJS,Angular|AngularJS,Vue|Vue.js|VueJS,Svelte,Redux,Tailwind CSS|Tailwind,GraphQL,Web accessibility|WCAG|a11y,Responsive design,Webpack,Vite,SCSS|Sass,jQuery,React Native,Flutter",
  ],
  [
    "Backend",
    "Build a job tracker with input validation, pagination and an error case. Document a successful request and a failed one.",
    "Python,Java,C++,C#,C,Go|Golang,Rust,Ruby,PHP,Kotlin,Swift,Scala,Dart,Node.js|NodeJS,Express|Express.js|ExpressJS,Django,Flask,FastAPI,Spring|Spring Boot,.NET|ASP.NET,REST APIs|REST|RESTful|REST API|RESTful APIs,Microservices,API design,Rails|Ruby on Rails,Laravel,WebSockets,OAuth|OAuth2,JWT,gRPC,NestJS,Android,iOS",
  ],
  [
    "Data",
    "Use a public dataset to answer a business question. Include a data quality check, a reproducible transformation and a chart or query result.",
    "SQL,PostgreSQL|Postgres,MySQL,SQLite,Redis,MongoDB,DynamoDB,Cassandra,NoSQL,Elasticsearch,Excel|Microsoft Excel,Tableau,Power BI|PowerBI,Looker,Google Sheets,Data visualization,Data analysis|Data analytics,Statistics,ETL,Data modeling,Data warehousing,Snowflake,BigQuery,Apache Spark|Spark|PySpark,Kafka|Apache Kafka,Airflow,dbt,Hadoop,Databricks,Pandas,NumPy,R,Matplotlib",
  ],
  [
    "Machine learning",
    "Create a reproducible experiment on public data. Record a baseline, check for leakage and explain three failure cases.",
    "Machine learning|ML,Deep learning,NLP|Natural language processing,Computer vision,TensorFlow,PyTorch,Scikit-learn|sklearn,Generative AI|GenAI,LLMs|LLM|Large language models,RAG|Retrieval augmented generation,LangChain,MLOps,Feature engineering,A/B testing,Prompt engineering,Artificial intelligence|AI",
  ],
  [
    "Infrastructure",
    "Ship a small demo to a local sandbox. Record setup steps, logs and a recovery procedure after a simulated failure.",
    "Linux,Bash|Shell scripting,Git,GitHub,GitHub Actions,GitLab,Docker,Kubernetes|K8s,CI/CD|continuous integration|continuous delivery|CICD,Jenkins,Terraform,Ansible,AWS|Amazon Web Services,Azure|Microsoft Azure,GCP|Google Cloud|Google Cloud Platform,DevOps,Serverless,Lambda|AWS Lambda,S3,EC2,Nginx,Prometheus,Grafana,Networking,TCP/IP,Cybersecurity,Information security,Cloud computing",
  ],
  [
    "Engineering",
    "Implement a small feature, document your trade-offs and add tests for normal, boundary and failure cases.",
    "Data structures|DSA,Algorithms|DSA,System design,Distributed systems,OOP|Object oriented programming|Object-oriented programming,Design patterns,Unit testing|Unit tests,Integration testing,Test automation,Jest,Vitest,Pytest,JUnit,Cypress,Playwright,Selenium,Postman,Debugging,TDD|Test driven development",
  ],
  [
    "Product & teamwork",
    "Write a one-page case study for a product improvement. Include a goal, constraints, an artifact and a peer feedback summary.",
    "Agile,Scrum,Jira,Kanban,Figma,UX|User experience,UI|User interface,User research,Wireframing,Prototyping,Product management,Project management,Stakeholder management,Communication|Communication skills,Leadership,Collaboration,Problem solving|Problem-solving,Marketing,SEO,Google Analytics,Salesforce,CRM,Technical writing,Sales",
  ],
];
export const catalog = tracks.flatMap(([track, project, terms]) =>
  terms.split(",").map((term) => {
    const aliases = term.split("|");
    return { name: aliases[0], track, project, aliases };
  }),
);
const preferred =
  /\b(preferred|bonus|optional|nice[- ]to[- ]have|a plus|desirable|good to have)\b/i;
const required =
  /\b(required|requirements|must[- ]have|essential|minimum|mandatory|responsibilities|core skills)\b/i;
function lines(text: string) {
  let optional = false;
  return text
    .replace(
      /,\s*(?=[^,;\n.]{1,50}\b(?:required|preferred|optional|not needed|unnecessary)\b)/gi,
      "; ",
    )
    .replace(
      /\b(?:any |a )?relational database(?: management system)?s?\b/gi,
      "SQL or PostgreSQL or MySQL or SQLite",
    )
    .split(
      /\n|;|(?<=[.!?])\s+|,\s*(?=(?:no |optional:|preferred:|required:))|\s+but\s+/i,
    )
    .filter(
      (s) =>
        !/\b(?:not (?:needed|required|necessary)|unnecessary|no (?:prior )?[^.;]{1,70}(?:needed|required|necessary)|without (?:any )?need for)\b/i.test(
          s,
        ),
    )
    .map((s) => {
      const line = s.trim();
      if (
        line.length < 65 &&
        (!line.includes(":") || line.endsWith(":")) &&
        /^(?:#+\s*)?(?:preferred|bonus|optional|nice|desirable|requirements|required|minimum|essential|must|responsibilities|core skills)/i.test(
          line,
        )
      )
        optional = preferred.test(line);
      return {
        line,
        weight: preferred.test(line)
          ? 1
          : required.test(line)
            ? 2
            : optional
              ? 1
              : 2,
      };
    });
}
function pattern(term: string) {
  const escaped = term
    .replace(/[.*+?^$(){}|[\]\\]/g, "\\$&")
    .replace(/ /g, "[\\s-]+");
  return new RegExp(
    (term === "JS" ? "(?<![.])" : "") +
      "(?<![\\p{L}\\p{N}_])" +
      escaped +
      "(?![\\p{L}\\p{N}_+#])",
    ["C", "R", "Go", "TS", "AI", "ML", "UI"].includes(term) ? "u" : "iu",
  );
}
// Keep negative statements and intentions out of both exact and semantic evidence.
// Preserve nearby work descriptions, even when the same skill occurs twice.
export function evidencePassages(text: string) {
  const unsupported = [
    /\b(?:no (?:prior |hands-on |professional )?(?:experience|knowledge|exposure|background|proficiency|skills?)|never (?:worked|used|built|deployed|tried|learned)|unfamiliar with|without(?: using)?)\b/i,
    /\b(?:not|haven['’]t|hasn['’]t|don['’]t|didn['’]t|isn['’]t) (?:yet )?(?:used|worked|familiar|experienced|proficient|know|use|have experience)\b/i,
    /\b(?:(?:interested in|currently|still) learning|(?:plan(?:ning)?|want|hope|intend|would like|aim) to (?:learn|study|explore|try|master|use)|will (?:learn|study|explore)|yet to (?:learn|use|try))\b/i,
    /\b(?:learning goals?|skills to learn|future plans?)\b/i,
  ];
  const positive =
    /(?:,|\band\b)\s*(?=(?:i\s+)?(?:built|used|created|developed|maintained|implemented|shipped|deployed|managed|wrote|worked|designed|experienced in)\b)/i;
  const results: string[] = [];
  let plannedSection = false;
  for (const row of text.split(/\r?\n/)) {
    const line = row.trim();
    if (
      /^(?:learning goals?|skills to learn|future plans?|currently learning)\s*:?\s*$/i.test(
        line,
      )
    ) {
      plannedSection = true;
      continue;
    }
    if (
      !line ||
      /^(?:work experience|experience|projects|education|certifications|(?:technical )?skills|employment|achievements)\s*:?\s*$/i.test(
        line,
      )
    )
      plannedSection = false;
    if (plannedSection) continue;
    for (const sentence of line.split(
      /;|,\s*(?=not\s)|(?<=[.!?])\s+|\b(?:but|however|although|whereas)\b/i,
    )) {
      for (const fragment of sentence.split(positive)) {
        const part = fragment.trim().replace(/^[•*-]\s*/, "");
        const start = unsupported.reduce((first, rule) => {
          const index = part.search(rule);
          return index < 0 ? first : Math.min(first, index);
        }, part.length);
        const claim =
          start === part.length
            ? part.trim()
            : part
                .slice(0, start)
                .replace(
                  /\b(?:and|or|have|has|am|i|is|with|do|did|was|are|in|for)\s*[,:\-–—]*\s*$/i,
                  "",
                )
                .replace(/[\s,:\-–—]+$/, "")
                .trim();
        if (
          !claim ||
          /^(?:no\b(?![- ]code)|not (?!only\b))|(?:^|[\s(])(?:not yet|planned|to learn|in progress)\s*[.)]*$/i.test(
            part.trim(),
          )
        )
          continue;
        if (
          start < part.length &&
          /(?:[:–—-]|\()\s*$/.test(part.slice(0, start))
        )
          continue;
        if (
          /^(?:(?:my|our|the) (?:colleague|manager|teammate|mentor|supervisor|coworker|friend) (?:used|wrote|built|designed|developed|maintained|deployed|implemented|shipped|created)|(?:i (?:was )?)?(?:recruiting|recruited|hiring|hired|interviewed) .*(?:developers?|engineers?|candidates?|specialists?))\b/i.test(
            claim,
          )
        )
          continue;
        if (incidental(claim)) continue;
        const own = claim
          .replace(
            /\b(?:team of |(?:work(?:ed|ing)?|collaborat(?:ed|ing)|partnered) (?:with|alongside) (?:a |the )?)(?:[\w.+#-]+ ){1,5}(?:developers?|engineers?|specialists?|team)\b/gi,
            "",
          )
          .trim();
        if (own) results.push(own);
      }
    }
  }
  return results;
}

export function excludedSkills(
  resume: string,
  names: string[],
  claims = evidencePassages(resume),
) {
  const accepted = claims.join("\n");
  const rejected = new Set<string>();
  for (const name of names) {
    const aliases = catalog.find((c) => c.name === name)?.aliases ?? [name];
    const patterns = aliases.map(pattern);
    if (
      patterns.some((p) => p.test(resume)) &&
      !patterns.some((p) => p.test(accepted))
    )
      rejected.add(name);
  }
  return rejected;
}

export function evidenceKind(line: string) {
  if (!line) return "No direct evidence";
  if (
    /\b(coursework|class|university|studied|academic|tutorial|certified|certification)\b/i.test(
      line,
    )
  )
    return "Study or credential";
  if (
    /\b(built|designed|deployed|shipped|developed|integrated|implemented|wrote|created|tested|maintained|optimized|delivered)\b/i.test(
      line,
    )
  )
    return "Applied in work";
  if (/\b(exposure|familiar|basic|introduced)\b/i.test(line))
    return "Familiarity";
  return "Mention only";
}
type Entry = (typeof catalog)[number];
export type Skill = Entry & {
  matched: boolean;
  weight: number;
  request: string;
  evidence: string;
  options?: string[];
  years?: number;
};
function years(line: string) {
  return Number(line.match(/\b(\d{1,2})\+?\s*(?:years?|yrs?)\b/i)?.[1] || 0);
}
export function matchRevision(
  text: string,
  requirements: Pick<Skill, "name" | "aliases" | "years">[],
) {
  const passages = evidencePassages(text);
  return requirements.map((s) => {
    const expressions = (s.aliases?.length ? s.aliases : [s.name]).map(pattern);
    return (
      passages.find(
        (line) =>
          expressions.some((p) => p.test(line)) &&
          years(line) >= (s.years || 0),
      ) || ""
    );
  });
}
export function analyze(
  resume: string,
  job: string,
  extra: string[] = [],
): Skill[] {
  const jd = lines(job),
    cv = evidencePassages(resume);
  const custom = [
    ...new Set(
      extra
        .map((x) => x.trim())
        .filter(
          (x) =>
            x &&
            !catalog.some((c) =>
              c.aliases.some((a) => a.toLowerCase() === x.toLowerCase()),
            ),
        ),
    ),
  ];
  const found: Skill[] = [
    ...catalog,
    ...custom.map((name) => ({
      name,
      aliases: [name],
      track: "Custom",
      project: tracks[5][1],
    })),
  ]
    .flatMap((skill) => {
      const expressions = skill.aliases.map(pattern);
      const matches = ({ line }: { line: string }) =>
        expressions.some((p) => p.test(line));
      const request = jd.filter(matches).sort((a, b) => b.weight - a.weight)[0];
      if (!request && skill.track !== "Custom") return [];
      const minimum = years(request?.line || "");
      const evidence =
        cv
          .filter((line) => matches({ line }))
          .sort(
            (a, b) =>
              Number(years(b) >= minimum) - Number(years(a) >= minimum) ||
              Number(evidenceKind(b) === "Applied in work") -
                Number(evidenceKind(a) === "Applied in work"),
          )[0] || "";
      return [
        {
          ...skill,
          weight: request?.weight ?? 2,
          request: request?.line || "Added manually",
          evidence,
          matched: !!evidence && years(evidence) >= minimum,
          ...(minimum ? { years: minimum } : {}),
        },
      ];
    })
    .sort((a, b) => b.weight - a.weight);
  const removed = new Set<Skill>();
  for (const { line } of jd) {
    if (!/\bor\b/i.test(line)) continue;
    const spans = found
      .filter((s) => s.request === line)
      .map((s) => {
        const hit = s.aliases
          .map((a) => pattern(a).exec(line))
          .filter((x) => x !== null)
          .sort((a, b) => a.index - b.index)[0]!;
        return { s, start: hit.index, end: hit.index + hit[0].length };
      })
      .sort((a, b) => a.start - b.start);
    for (let i = 0; i < spans.length; i++) {
      let j = i,
        hasOr = false;
      while (j + 1 < spans.length) {
        const between = line.slice(spans[j].end, spans[j + 1].start).trim();
        if (!/^(?:,|,?\s*or)$/i.test(between)) break;
        j++;
        if (/or/i.test(between)) {
          hasOr = true;
          if (!/^\s+or\s+/i.test(line.slice(spans[j].end))) break;
        }
      }
      if (!hasOr) continue;
      const group = spans.slice(i, j + 1).map((x) => x.s);
      const chosen = group.find((s) => s.matched) || group[0];
      chosen.options = group.map((s) => s.name);
      chosen.aliases = group.flatMap((s) => s.aliases);
      for (const item of group) if (item !== chosen) removed.add(item);
      i = j;
    }
  }
  return found.filter((s) => !removed.has(s));
}
export function mentions(text: string) {
  return [...new Set(analyze("", text).flatMap((s) => s.options || [s.name]))];
}
export function score(skills: Pick<Skill, "weight" | "matched">[]) {
  const total = skills.reduce((s, x) => s + x.weight, 0);
  return total
    ? Math.round(
        (100 * skills.reduce((s, x) => s + (x.matched ? x.weight : 0), 0)) /
          total,
      )
    : 0;
}
export const prerequisites: Record<string, string[]> = {
  "Node.js": ["JavaScript"],
  Express: ["Node.js"],
  NestJS: ["Node.js", "TypeScript"],
  Spring: ["Java"],
  "Tailwind CSS": ["CSS"],
  "Scikit-learn": ["Python", "Machine learning"],
  TensorFlow: ["Python", "Machine learning"],
  SQLite: ["SQL"],
  Jest: ["JavaScript"],
  JUnit: ["Java"],
  Pytest: ["Python"],
  FastAPI: ["Python"],
  "React Native": ["React"],
  "Next.js": ["React"],
  React: ["JavaScript"],
  TypeScript: ["JavaScript"],
  Redux: ["React"],
  Kubernetes: ["Docker"],
  "GitHub Actions": ["Git"],
  Django: ["Python"],
  Flask: ["Python"],
  Pandas: ["Python"],
  NumPy: ["Python"],
  "Deep learning": ["Machine learning"],
  PyTorch: ["Python"],
  PostgreSQL: ["SQL"],
  MySQL: ["SQL"],
  RAG: ["LLMs"],
};
export function roadmap(
  skills: (Skill & { level?: number })[],
  budget: number,
) {
  const gaps = skills.filter((x) => !x.matched),
    ordered: (Skill & { level?: number })[] = [];
  function add(x: Skill & { level?: number }) {
    if (ordered.includes(x)) return;
    for (const n of Object.hasOwn(prerequisites, x.name)
      ? prerequisites[x.name]
      : []) {
      const dep = gaps.find((g) => g.name === n);
      if (dep) add(dep);
    }
    ordered.push(x);
  }
  gaps.forEach(add);
  let hours = 0;
  return ordered.map((x) => {
    const start = Math.floor(hours / budget) + 1;
    const effort =
      (x.weight === 2 ? 8 : 4) *
      (x.level === 2 ? 0.5 : x.level === 0 ? 1.5 : 1);
    hours += effort;
    return { ...x, start, end: Math.ceil(hours / budget), effort };
  });
}
