import { nearest } from "./semantic";
import { concepts } from "./insights";

export async function reviewAnswer(
  answer: string,
  skill: string,
  question: string,
) {
  const conceptsForSkill = Object.hasOwn(concepts, skill)
    ? concepts[skill]
    : "";
  const rubric = [
    [
      "Topic",
      skill + " " + conceptsForSkill,
      "Which specific feature of " + skill + " would you use here, and why?",
    ],
    [
      "Question",
      question,
      "How would you answer the original question in one sentence?",
    ],
    [
      "Decision",
      "I chose one approach over an alternative because of a constraint or trade-off.",
      "What alternative did you consider, and what made you choose this approach?",
    ],
    [
      "Validation",
      "I measured the change in performance and verified results with a test or benchmark.",
      "Which test or before-and-after measurement could verify your result?",
    ],
    [
      "Failure modes",
      "I handled errors, failures, unexpected inputs and edge cases.",
      "Which input or failure would break this solution, and how would you handle it?",
    ],
  ];
  const passages = answer
    .split(/\n|(?<=[.?!])\s+/)
    .flatMap((line) => line.match(/.{1,230}/gu) || [])
    .join("\n");
  const rows = await nearest(
    passages,
    rubric.map((r) => r[0]),
    () => {},
    rubric.map((r) => r[1]),
  );
  if (!rows.length)
    throw Error("Use complete sentences to compare your answer.");
  const topic = rows.find((r) => r.name === "Topic")!;
  const prompt = rows.find((r) => r.name === "Question")!;
  const weakest = rows
    .filter((r) => !["Question", "Topic"].includes(r.name))
    .at(-1)!;
  const focus =
    topic.similarity < 0.23
      ? topic
      : prompt.similarity < 0.18
        ? prompt
        : weakest;
  const tip = rubric.find((r) => r[0] === focus.name)![2];
  return {
    tip,
    focus: focus.name,
    quote: prompt.text,
    topic: topic.text,
    related: topic.similarity >= 0.23,
  };
}
