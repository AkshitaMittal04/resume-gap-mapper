// High precision prompts for common misconceptions. Absence of a match
// never implies the answer is correct.
const patterns = new Map<string, RegExp>([
  [
    "PostgreSQL",
    /\b(?:postgres(?:ql)?|the planner) always uses (?:an |the )?index\b/i,
  ],
  [
    "MongoDB",
    /\bmulti[- ]document (?:writes|updates|operations) are (?:always|automatically) atomic\b/i,
  ],
  [
    "CSS",
    /\b(?:the )?(?:last|most specific) (?:rule|selector|declaration) always wins\b/i,
  ],
  [
    "Node.js",
    /\b(?:async functions? (?:always |automatically )?runs? (?:on|in) (?:a )?(?:separate|new) thread|cpu[- ]heavy (?:tasks|work) can never block the event loop)\b/i,
  ],
  [
    "CI/CD",
    /\bcontinuous delivery always (?:releases|deploys) (?:automatically |every change )?to production\b/i,
  ],
  [
    "Next.js",
    /\bapp router (?:pages|layouts) are client components by default\b/i,
  ],
  [
    "Kubernetes",
    /\breadiness probes? (?:always )?restarts? (?:the |a )?container\b/i,
  ],
  [
    "Playwright",
    /\blocators (?:always )?require (?:explicit |fixed )?sleeps\b/i,
  ],
  [
    "Machine learning",
    /\b(?:fit|fitted|trained) (?:the |a )?(?:scaler|normalizer|standardizer) on (?:the )?(?:entire|whole|full) dataset before (?:a |the )?(?:split|splitting)\b/i,
  ],

  [
    "TypeScript",
    /\b(?:interfaces?|type (?:annotations?|assertions?)) (?:automatically |always )?(?:validate|check|enforce|verify)s?\b.{0,75}\b(?:runtime|run time|json|api responses?)\b/i,
  ],
  [
    "SQL",
    /\b(?:indexes|indices) (?:always (?:improve|speed up)|never slow down) (?:all )?(?:queries|writes|inserts|updates|reads)\b/i,
  ],
  [
    "React",
    /\b(?:setState|state setters?) (?:always )?(?:immediately|synchronously) (?:update|change)s? (?:the )?state\b/i,
  ],
  [
    "JavaScript",
    /\b(?:async functions?|await) (?:always )?(?:block[s]? the (?:entire )?event loop|run[s]? (?:on|in) (?:a )?(?:new|separate) thread)\b/i,
  ],
  ["Python", /\b(?:lists are immutable|tuples are mutable)\b/i],
  [
    "Docker",
    /\b(?:each|every) (?:docker )?container (?:has|runs) its own (?:linux )?kernel\b/i,
  ],
  ["Java", /\bjava (?:passes objects|uses pass) by reference\b/i],
  [
    "Git",
    /\bgit revert (?:deletes|removes|erases) (?:the )?(?:original )?commit from (?:the )?history\b/i,
  ],
  [
    "REST APIs",
    /\bidempotent (?:requests|operations|methods) (?:must|always) return (?:the )?same (?:status|response)\b/i,
  ],
  [
    "HTML",
    /\badding (?:a )?(?:button role|role=.button.) (?:automatically )?(?:adds|enables) keyboard (?:support|handling)\b/i,
  ],
]);
export function suspectClaim(skill: string, answer: string) {
  const pattern = patterns.get(skill);
  if (!pattern) return;
  return answer
    .split(/\n|[.!?](?=\s|$)/)
    .map((s) => s.trim())
    .find(
      (line) =>
        pattern.test(line) &&
        !/\b(?:false|incorrect|wrong|mistake|myth|not|avoid|never said|misconception|untrue|isn't|don't|doesn't)\b/i.test(
          line,
        ),
    );
}
