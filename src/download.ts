import * as pdfMake from "pdfmake/build/pdfmake";
import vfs from "pdfmake/build/vfs_fonts";
import type { Content } from "pdfmake";
import type { Report } from "./main";
import { score, roadmap } from "./engine";
import { practice } from "./practice.mjs";
import { day } from "./career";

export async function downloadReport(report: Report) {
  pdfMake.addVirtualFileSystem(vfs);
  const { skills, hours, done } = report;
  const gaps = skills.filter((s) => !s.matched);
  const schedule = report.steps.length
    ? report.steps
    : roadmap(
        skills.map((s) => ({ ...s, level: report.levels?.[s.name] })),
        hours,
      );
  const ink = "#163b40",
    green = "#076c60";
  const heading = (text: string): Content => ({
    text,
    fontSize: 15,
    bold: true,
    margin: [0, 17, 0, 7],
    color: ink,
  });
  const table = (rows: string[][], widths: (number | "*")[]): Content => ({
    table: {
      headerRows: 1,
      widths,
      body: rows.map((row, i) =>
        row.map((text) => ({
          text,
          bold: !i,
          color: i ? ink : "#ffffff",
          fillColor: !i ? green : i % 2 ? "#ebf5f2" : "#f7faf9",
          margin: [3, 4, 3, 4],
        })),
      ),
    },
    layout: "noBorders",
  });
  const content: Content[] = [
    {
      text: "SKILL COVERAGE REPORT     /     " + day(),
      fontSize: 9,
      bold: true,
      color: green,
      characterSpacing: 1,
    },
    {
      text: report.title || "Target role",
      bold: true,
      fontSize: 24,
      margin: [0, 8, 0, 15],
    },
    table(
      [
        ["Weighted coverage", "Skills matched", "Required gaps"],
        [
          skills.length ? score(skills) + "%" : "—",
          skills.length - gaps.length + " of " + skills.length,
          String(gaps.filter((s) => s.weight === 2).length),
        ],
      ],
      ["*", "*", "*"],
    ),
    {
      text: "Required skills count twice. Coverage reflects recorded matches, including manual edits. It does not estimate hiring probability.",
      margin: [0, 10, 0, 2],
      color: "#466569",
    },
    heading("Skills to prioritize"),
    {
      text: gaps.length
        ? gaps.map((s) => s.name).join("  ·  ")
        : skills.length
          ? "All detected requirements have a match."
          : "No detected requirements.",
    },
    heading("Skills with evidence"),
    {
      text:
        skills
          .filter((s) => s.matched)
          .map((s) => s.name)
          .join("  ·  ") || "No matches yet.",
    },
  ];
  if (report.roles?.length)
    content.push(
      heading("Other roles"),
      table(
        [
          ["Role", "Coverage"],
          ...report.roles.map((r) => [r.title, score(r.skills) + "%"]),
        ],
        ["*", 90],
      ),
    );
  if (schedule.length) {
    content.push(
      heading("Practice schedule · " + hours + " hours per week"),
      table(
        [
          ["Week", "Skill", "Hours", "Progress"],
          ...schedule.map((s) => [
            s.start === s.end ? String(s.start) : s.start + "–" + s.end,
            s.name,
            String(s.effort),
            done.includes(s.name) ? "Complete" : "Planned",
          ]),
        ],
        [65, "*", 55, 85],
      ),
    );
    content.push(heading("First project"));
    const skill = schedule.find((s) => !done.includes(s.name)) || schedule[0];
    content.push(
      { text: skill.name, bold: true, color: green },
      {
        text:
          practice.get(skill.name)?.[0] ||
          skill.project ||
          "Build a demonstration and document how you tested it.",
      },
    );
  }
  if (skills.length)
    content.push(
      heading("Requirement breakdown"),
      table(
        [
          ["Skill", "Priority", "Status"],
          ...skills.map((s) => [
            s.name,
            s.weight === 2 ? "Required" : "Preferred",
            s.matched ? "Matched" : "Gap",
          ]),
        ],
        ["*", 100, 80],
      ),
    );
  await pdfMake
    .createPdf({
      pageSize: "A4",
      pageMargins: [42, 62, 42, 56],
      defaultStyle: { fontSize: 10, color: ink, lineHeight: 1.22 },
      info: { title: "Resume Gap Mapper · " + report.title },
      header: {
        text: "Resume Gap Mapper",
        margin: [42, 24],
        bold: true,
        color: green,
        fontSize: 12,
      },
      footer: (page, pages) => ({
        text: "Resume Gap Mapper     /     " + page + " of " + pages,
        alignment: "right",
        margin: [42, 16],
        fontSize: 9,
        color: green,
      }),
      content,
    })
    .download("Resume-Gap-Mapper-" + day() + ".pdf");
}
