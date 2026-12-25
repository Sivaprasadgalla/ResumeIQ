import type {
  TailoredModelOutput,
  TailoredResult,
} from "../../src/schemas/tailored-resume";

// People, employers and contact details are invented.
export const SOURCE_RESUME = `Alex Sample
Frontend Engineer
alex@example.test | (202) 555-0147 | linkedin.com/in/alex-sample
Skills: JavaScript, TypeScript, React, Next.js, Jest, Git
Example Studio - Frontend Engineer, Leeds
Jan 2022 - Present
• Built an internal analytics dashboard in React and TypeScript used by 40
support agents.
• Helped with migrating pages from jQuery to React.
• Responsible for writing unit tests with Jest.
Sample Labs - Junior Developer
2020 - 2021
• Fixed bugs in customer websites.
B.Tech in Computer Science, Example University, 2020`;

export const TARGET_JOB =
  "Senior Frontend Engineer at Northwind Example.\nRequires React, TypeScript, GraphQL and unit testing. AWS is a plus.\nMentor junior engineers.";

/** A mostly faithful answer with one invented claim of each kind. */
export const MODEL_RESUME: TailoredModelOutput = {
  applicantName: "Alex Sample",
  headline: "Senior Frontend Engineer",
  location: "Leeds",
  summary:
    "Frontend Engineer who builds React and TypeScript applications. Proven expert in GraphQL.",
  skills: [
    { label: "Frontend", items: ["React", "TypeScript", "GraphQL", "Java"] },
    { label: "Testing", items: ["Jest"] },
  ],
  sections: [
    {
      kind: "experience",
      entries: [
        {
          title: "Frontend Engineer",
          organization: "Example Studio",
          location: "Leeds",
          dates: "Jan 2022 - Present",
          bullets: [
            {
              text: "Built a React and TypeScript analytics dashboard used by 40 support agents.",
              match: null,
              lines: [7, 8],
            },
            {
              text: "Migrated pages from jQuery to React.",
              match: null,
              lines: [9],
            },
            { text: "Wrote unit tests with Jest.", match: null, lines: [10] },
            {
              text: "Mentored junior engineers on AWS.",
              match: null,
              lines: [99],
            },
          ],
        },
        {
          title: "Junior Developer",
          organization: "Sample Labs",
          location: null,
          dates: "2019 - 2021",
          bullets: [
            {
              text: "Fixed bugs in customer websites.",
              match: null,
              lines: [13],
            },
          ],
        },
      ],
    },
    {
      kind: "education",
      entries: [
        {
          title: "B.Tech in Computer Science",
          organization: "Example University",
          location: null,
          dates: "2020",
          bullets: [],
        },
      ],
    },
  ],
};

/** A validated API response for browser tests that use the PDF fixture. */
export const TAILORED_RESPONSE: TailoredResult = {
  resume: {
    name: "Sample Product Designer",
    headline: "Product Designer",
    contact: "",
    summary: "Product designer who works with TypeScript and design systems.",
    skills: ["Core: TypeScript, Design systems"],
    sections: [
      {
        kind: "experience",
        entries: [
          {
            title: "Product Designer",
            organization: "Example Studio",
            location: "Leeds",
            dates: "2022 - Present",
            bullets: ["Built design systems with TypeScript."],
          },
        ],
      },
    ],
  },
  review: {
    changes: [
      {
        before: "Skills: TypeScript and design systems",
        after: "Built design systems with TypeScript.",
      },
    ],
    restored: 1,
    removed: ["GraphQL"],
    toCheck: [
      "Compare these with your original: Product Designer, Example Studio, 2022 - Present.",
    ],
  },
};
