// High precision prompts for common misconceptions. Absence of a match
// never implies the answer is correct.
const patterns = new Map<string, RegExp>([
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
    .split(/[\n.!?]+/)
    .map((s) => s.trim())
    .find(
      (line) =>
        pattern.test(line) &&
        !/\b(?:false|incorrect|wrong|mistake|myth|not|never said|misconception|untrue|isn't|don't|doesn't)\b/i.test(
          line,
        ),
    );
}
