import { matchRevision, score, type Skill } from "./engine.ts";

export type Opening = {
  company: string;
  title: string;
  url: string | null;
  location: string;
  description: string;
  updated: string;
  skills: string[];
};
export type Application = {
  id: string;
  company: string;
  role: string;
  stage: string;
  deadline: string;
  url: string;
  notes: string;
};
export type Activity = {
  summary?: string;
  date: string;
  kind: string;
  skill: string;
};
export function day(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
function monday(date: string) {
  const index = Date.parse(date + "T00:00:00Z") / 86400000;
  return Math.floor((index + 3) / 7);
}
export function streak(log: Activity[], today = day()) {
  const date = monday(today);
  const weeks = new Set(
    log.filter((row) => row.date <= today).map((row) => monday(row.date)),
  );
  const active = weeks.has(date);
  let n = 0;
  for (let w = date - (active ? 0 : 1); weeks.has(w); w--) n++;
  return {
    active,
    count: n,
    history: Array.from({ length: 8 }, (_, i) => weeks.has(date - 7 + i)),
  };
}
export function demand(posts: Pick<Opening, "skills" | "company">[]) {
  const rows = new Map<
    string,
    { skill: string; count: number; employers: Set<string> }
  >();
  for (const p of posts)
    for (const skill of new Set(p.skills)) {
      const row = rows.get(skill) ?? {
        skill,
        count: 0,
        employers: new Set<string>(),
      };
      row.count++;
      row.employers.add(p.company);
      rows.set(skill, row);
    }
  return [...rows.values()].sort(
    (a, b) => b.count - a.count || a.skill.localeCompare(b.skill),
  );
}
export function compareRevision(skills: Skill[], text: string) {
  const matches = matchRevision(text, skills);
  const revised = skills.map((s, i) => {
    const evidence = matches[i];
    return { ...s, matched: !!evidence, evidence };
  });
  return {
    before: score(skills),
    after: score(revised),
    gained: revised.filter((s, i) => s.matched && !skills[i].matched),
    lost: revised.filter((s, i) => !s.matched && skills[i].matched),
    missing: revised.filter((s) => !s.matched),
  };
}
export function feedback(answer: string, skill: string) {
  const checks = [
    {
      name: "Context",
      pass: /\b(?:problem|goal|needed|user|task|requirement|constraint|challenge|issue|customer|team)\b/i.test(
        answer,
      ),
      tip: "Who had the problem and what did they need?",
    },
    {
      name: "Your action",
      pass: /\bI (?:built|used|tested|implemented|designed|compared|chose|selected|would|created|added|changed|wrote|led|fixed|debugged|measured|reduced|developed)\b/i.test(
        answer,
      ),
      tip: "Describe one concrete decision you made with " + skill + ".",
    },
    {
      name: "Trade-off",
      pass: /\b(?:because|instead|trade-?off|versus|alternative|risk|cost|however|compared|although)\b/i.test(
        answer,
      ),
      tip: "What alternative did you reject, and why?",
    },
    {
      name: "Evidence",
      pass: /\b(?:tested|validated|measured|benchmark\w*|verified|feedback|latency|metric\w*|assertion\w*)\b|\d+\s*(?:%|ms\b|seconds?\b)/i.test(
        answer,
      ),
      tip: "How would you verify the result? Use a real measurement or describe a test.",
    },
  ];
  return {
    checks,
    follow:
      checks.find((c) => !c.pass)?.tip ||
      "What would break first at ten times the current workload, and how would you detect it?",
  };
}
export function deadlineLabel(date: string, today = day()) {
  if (!date) return "No deadline";
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  return days < 0
    ? "Overdue"
    : days === 0
      ? "Due today"
      : days === 1
        ? "Due tomorrow"
        : "Due in " + days + " days";
}
