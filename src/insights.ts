import {
  excludedSkills,
  analyze,
  score,
  prerequisites,
  type Skill,
} from "./engine.ts";
export type Role = {
  title: string;
  skills: Pick<Skill, "name" | "weight" | "matched">[];
};
export function roleFrom(cv: string, text: string): Role {
  return {
    title: text.trim().split("\n")[0].slice(0, 65),
    skills: analyze(cv, text).map(({ name, weight, matched }) => ({
      name,
      weight,
      matched,
    })),
  };
}
export function projected(role: Role, picks: string[]) {
  return score(
    role.skills.map((s) => ({
      ...s,
      matched: s.matched || picks.includes(s.name),
    })),
  );
}

// Each candidate is paid for once across roles. Normalize gains per posting so
// a long job description doesn't dominate the objective.
export function planHours(
  roles: Role[],
  hours: number,
  levels: Record<string, number> = {},
) {
  const jobs = roles.filter((r) => r.skills.length);
  const items = new Map<
    string,
    {
      name: string;
      hours: number;
      gain: number;
      roles: number;
      required: number;
    }
  >();
  for (const job of jobs) {
    const total = job.skills.reduce((n, s) => n + s.weight, 0);
    for (const skill of job.skills) {
      if (skill.matched) continue;
      const { name, weight } = skill;
      const row = items.get(name) ?? {
        name,
        hours: 0,
        gain: 0,
        roles: 0,
        required: 0,
      };
      const level = Object.hasOwn(levels, name) ? levels[name] : undefined;
      row.hours = Math.max(
        row.hours,
        (weight === 2 ? 8 : 4) * (level === 0 ? 1.5 : level === 2 ? 0.5 : 1),
      );
      row.roles++;
      row.required += Number(weight === 2);
      row.gain += (100 * weight) / total / jobs.length;
      items.set(name, row);
    }
  }
  const capacity = Math.max(0, Math.min(80, Math.floor(hours) || 0));
  const best = Array.from({ length: capacity + 1 }, () => ({
    gain: 0,
    used: 0,
    names: [] as string[],
  }));
  for (const item of items.values()) {
    for (let h = capacity; h >= item.hours; h--) {
      const prev = best[h - item.hours],
        gain = prev.gain + item.gain,
        used = prev.used + item.hours;
      if (
        gain > best[h].gain + 1e-8 ||
        (Math.abs(gain - best[h].gain) < 1e-8 && used < best[h].used)
      )
        best[h] = { gain, used, names: [...prev.names, item.name] };
    }
  }
  const result = best[capacity];
  return {
    ...result,
    items: result.names
      .map((n) => items.get(n)!)
      .sort((a, b) => b.gain - a.gain),
  };
}
// Maximize combined normalized coverage up to the target for each role.
// Recompute marginal gain after each choice so already-covered roles stop contributing.
export function optimize(roles: Role[], limit: number, target = 90) {
  const candidates = [
    ...new Set(
      roles.flatMap((r) =>
        r.skills.filter((x) => !x.matched).map((x) => x.name),
      ),
    ),
  ];
  const chosen: string[] = [];
  const benefit = (role: Role, picks: string[]) => {
    const total = role.skills.reduce((a, b) => a + b.weight, 0);
    return total
      ? Math.min(
          target,
          (role.skills.reduce(
            (a, b) => a + (b.matched || picks.includes(b.name) ? b.weight : 0),
            0,
          ) *
            100) /
            total,
        )
      : 0;
  };
  while (chosen.length < limit) {
    const before = roles.map((r) => benefit(r, chosen));
    let best = "",
      gain = 0;
    for (const name of candidates) {
      if (chosen.includes(name)) continue;
      const next = [...chosen, name];
      const delta = roles.reduce(
        (a, r, i) => a + benefit(r, next) - before[i],
        0,
      );
      if (delta > gain + 1e-7) {
        best = name;
        gain = delta;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen;
}
export function parents(name: string) {
  return Object.hasOwn(prerequisites, name) ? prerequisites[name] : [];
}
export const concepts: Record<string, string> = {
  SQL: "relational database queries joins aggregations and stored procedures",
  Java: "Java virtual machine JVM services Spring Boot backend",
  "REST APIs": "HTTP endpoints GET POST requests JSON web services",
  Docker: "containerized applications Dockerfile images and container builds",
  Kubernetes: "orchestrated container workloads pods clusters Helm deployments",
  "CI/CD": "automated testing pipelines build deployment workflows",
  "Machine learning":
    "trained predictive classifiers regression and classification models",
  "Data visualization":
    "built charts graphs interactive dashboards and visual reports",
  "Data analysis":
    "explored datasets to find patterns trends and business insights",
  React: "JSX components state hooks user interface",
  Python: "Python scripts pandas notebooks Flask Django",
  "Unit testing": "isolated automated tests assertions mocks test suites",
  Leadership: "led a team supervised mentored and coached engineers",
  Collaboration: "worked with cross-functional teams across departments",
  Communication:
    "presented findings to stakeholders and explained technical decisions",
  AWS: "Amazon cloud S3 EC2 Lambda infrastructure",
};
const relations: Record<string, string[]> = {
  SQL: ["PostgreSQL", "MySQL", "SQLite"],
  Java: ["Spring"],
  Python: ["Django", "FastAPI", "Pandas", "Flask", "Pytest"],
  React: ["Next.js", "Redux"],
  Docker: ["Kubernetes"],
  "Machine learning": ["Scikit-learn", "TensorFlow", "PyTorch"],
  "CI/CD": ["GitHub Actions", "Jenkins"],
  AWS: ["EC2", "S3"],
  JavaScript: ["React", "Node.js"],
  "Unit testing": ["Jest", "JUnit", "Pytest", "Vitest"],
};
export function related(cv: string, gaps: string[]) {
  const found = analyze(cv, Object.values(relations).flat().join(", ")).filter(
    (s) => s.matched,
  );
  const blocked = excludedSkills(cv, gaps);
  return gaps.flatMap((name) => {
    if (blocked.has(name)) return [];
    const hint = found.find(
      (s) => Object.hasOwn(relations, name) && relations[name].includes(s.name),
    );
    return hint
      ? [{ name, reason: hint.name + " is related", text: hint.evidence }]
      : [];
  });
}
export function improve(line: string, impact: string) {
  const action = line
    .trim()
    .replace(
      /^(?:[-•*]\s*)?(?:i\s+)?(made|did|helped with|was responsible for|worked on|created)\s+/i,
      (_, verb: string) =>
        /helped|worked|responsible|did/i.test(verb)
          ? "Contributed to "
          : "Built ",
    );
  return (
    action.replace(/[. ]+$/, "") +
    (impact.trim() ? " — " + impact.trim().replace(/[. ]+$/, "") : "") +
    "."
  );
}
