import { describe, expect, it } from "vitest";
import { findUnsupportedClaims } from "@/features/letter/claims";

const sources = {
  resume:
    "Alex Sample\nFrontend engineer with 4 years building React and TypeScript web applications.\nSkills: JavaScript, TypeScript, React, Next.js, Jest, Git\nExample Studio - Frontend Engineer, 2022 - 2026\nBuilt an internal analytics dashboard in React and TypeScript used by the support team.\nResponsible for fixing bugs and writing unit tests with Jest.\nWorked with designers on a shared component library.\nSample Labs - Junior Developer, 2021 - 2022\nHelped with migrating pages from jQuery to React.\nB.Tech in Computer Science, Example University, 2021",
  job: "Senior Frontend Engineer. Requires GraphQL. Lead the design system and improve web performance.",
  names: ["Senior Frontend Engineer", "Northwind Example"],
};
const check = (letter: string) => findUnsupportedClaims(letter, sources);
const terms = (letter: string) => check(letter).flatMap((c) => c.terms);

describe("cover letter claim check", () => {
  // Sentences returned by the hosted model for a synthetic resume.
  it.each([
    [
      "My primary focus was building an internal analytics dashboard for the support team, where I gained extensive experience in application architecture.",
      ["extensive", "architecture"],
    ],
    [
      "Additionally, I collaborated with designers on a shared component library, which helped streamline our development process.",
      ["streamline"],
    ],
    [
      "At Example Studio, I played an integral role in building an internal analytics dashboard using React and TypeScript.",
      ["integral"],
    ],
    [
      "I regularly collaborated with designers on a shared component library to maintain consistency across the interface.",
      ["consistency"],
    ],
    [
      "My experience with React has allowed me to contribute effectively to data-driven decision-making processes in my previous roles.",
      ["effectively", "data-driven", "decision-making"],
    ],
  ])("flags: %s", (sentence, expected) =>
    expect(terms(sentence)).toEqual(expected),
  );
  it.each([
    "As a frontend engineer with four years of experience, I built web applications using React and TypeScript.",
    "Previously, at Sample Labs, I helped with migrating pages from jQuery to React.",
    "I hold a B.Tech in Computer Science from Example University, completed in 2021.",
    "I am interested in the opportunity to lead the design system and improve performance at Northwind Example.",
    "I am eager to learn GraphQL with your team.",
    "I look forward to discussing the Senior Frontend Engineer role.",
  ])("accepts: %s", (sentence) => expect(terms(sentence)).toEqual([]));
  it("flags unsupported numbers and tools, including those from the job", () => {
    expect(terms("I have seven years of experience with React.")).toEqual([
      "seven",
    ]);
    expect(terms("I built the dashboard with GraphQL and Kubernetes.")).toEqual(
      ["GraphQL", "Kubernetes"],
    );
  });
  it("skips the greeting and sign-off and reports exact positions once", () => {
    const line = "I led a team of 12 engineers.";
    const letter = `Dear Morgan Expert Lead,\n\nI build dashboards. ${line} ${line}\n\nSincerely,\nAlex Sample`;
    const found = check(letter);
    expect(found).toHaveLength(1);
    expect(found[0].terms).toEqual(["12", "led"]);
    expect(letter.slice(found[0].start).startsWith(line)).toBe(true);
  });
});
