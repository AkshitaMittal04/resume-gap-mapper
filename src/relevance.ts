// A topic can be the subject of an event, sale or recruitment task.
// Remove the incidental clause, preserving a separately described contribution.
const context =
  /\b(?:conference|event|workshop|meetup|course|bootcamp|retreat|training|seminar|summit|webinar|books?|classes?|interviews?|team|group|department|candidates?|developers?|specialists?|consultants?|engineers?)\b/i;
const support =
  /^(?:i\s+)?(?:(?:organized|arranged|coordinated) (?:the )?(?:travel|transport|lodging|catering|logistics|tickets|rooms|accommodation|flights)|ordered|purchased|scheduled|reserved|booked|budgeted for|recruited|hired|interviewed|sold|photographed|catered|served|delivered catering|prepared meals|handled invoices?|handled invoice processing|tracked tickets|sent invoices?)\b/i;
export function incidental(line: string) {
  if (/\b(?:using|via|built with|written in)\s+[\w.+#-]+/i.test(line))
    return false;
  return (
    (context.test(line) && support.test(line)) ||
    /^(?:i\s+)?(?:wrote|edited|proofread|published|designed)\s+(?:a |an )?(?:marketing copy|promotional (?:emails?|material)|job (?:postings?|descriptions?|ads?|adverts?)|sales brochures?)\b/i.test(
      line,
    ) ||
    /\b(?:as (?:a |an )?(?:photographer|caterer|recruiter|event planner)|was (?:a |an )?(?:customer|client|sponsor) of|(?:react|go) to (?:feedback|customer|complaints?|changes?))\b/i.test(
      line,
    )
  );
}
export const threshold = 0.32;
const signals: Record<string, RegExp> = {
  "Unit testing":
    /\b(?:mock(?:ed|ing)? (?:dependencies|objects|services)|jest|pytest|junit|vitest)\b/i,
  "Data analysis": /\b(?:churn|cohort|retention|funnel|conversion rates?)\b/i,
  "Data visualization": /\b(?:power bi|tableau|dashboards?|plots?|charts?)\b/i,
  "REST APIs": /\b(?:HTTP|JSON)\b.*\b(?:handlers?|endpoints?|resources?)\b/i,
  Collaboration: /\b(?:collaborated|partnered|paired|coordinated)\s+with\b/i,
};
// Require both a subject-specific cue and applied language for borderline hits.
export function deservesReview(name: string, line: string, cosine: number) {
  if (cosine >= threshold) return true;
  return (
    cosine >= 0.18 &&
    Object.hasOwn(signals, name) &&
    signals[name].test(line) &&
    /\b(?:built|designed|created|implemented|partnered|maintained|analyzed|analysed|calculated|measured|used|mocked|collaborated|coordinated|tested|wrote|paired)\b/i.test(
      line,
    )
  );
}
