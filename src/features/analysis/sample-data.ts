export type Sample = {
  id: string;
  role: string;
  company: string;
  date: string;
  matched: number;
  partial: number;
  missing: number;
  experience: number;
  keywords: number;
  qualifications: number;
  suggestions: string[];
};
export const samples: Sample[] = [
  {
    id: "product",
    role: "Senior Product Designer",
    company: "Forma Studio",
    date: "2026-12-08",
    matched: 12,
    partial: 3,
    missing: 1,
    experience: 90,
    keywords: 80,
    qualifications: 100,
    suggestions: [
      "Clarify your role in design research.",
      "Connect a portfolio example to design systems.",
      "Describe your handoff process.",
      "Include accessibility testing experience if applicable.",
    ],
  },
  {
    id: "ux",
    role: "UX Designer",
    company: "Northline",
    date: "2026-12-05",
    matched: 9,
    partial: 2,
    missing: 3,
    experience: 80,
    keywords: 75,
    qualifications: 100,
    suggestions: [
      "Add a relevant research example.",
      "Describe how findings informed a design decision.",
    ],
  },
  {
    id: "systems",
    role: "Design Systems Lead",
    company: "Fieldwork",
    date: "2026-12-02",
    matched: 10,
    partial: 4,
    missing: 2,
    experience: 85,
    keywords: 90,
    qualifications: 80,
    suggestions: [
      "Describe component ownership.",
      "Clarify how you support teams.",
      "Add a relevant governance example.",
    ],
  },
];
export function categories(s: Sample) {
  return [
    {
      name: "Skills",
      value:
        (100 * (s.matched + s.partial / 2)) /
        (s.matched + s.partial + s.missing),
      weight: 40,
    },
    { name: "Experience", value: s.experience, weight: 30 },
    { name: "Keywords", value: s.keywords, weight: 20 },
    { name: "Qualifications", value: s.qualifications, weight: 10 },
  ];
}
export function matchScore(s: Sample) {
  return Math.round(
    categories(s).reduce((sum, c) => sum + (c.value * c.weight) / 100, 0),
  );
}
export function formatDate(s: Sample) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(s.date));
}
