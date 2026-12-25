import type {
  EvaluatedRequirement,
  RequirementCategory,
  RequirementPriority,
} from "@/schemas/analysis";

/**
 * Common names a job can ask for, with other spellings after the first. The
 * model sometimes skips requirements, which makes the score too high. This list
 * catches those it knows; anything else still depends on the model.
 */
const TOOLS = `
JavaScript|JS; TypeScript|TS; Python; Java; C#; C++; PHP; Ruby; Kotlin; Swift; Rust; Golang; Scala; SQL; Bash
HTML5|HTML; CSS3|CSS; Sass|SCSS; Tailwind CSS|Tailwind|TailwindCSS; Bootstrap; Material UI|MUI
React Native; React|React.js|ReactJS; Next.js|NextJS; Vue.js|Vue|VueJS; Nuxt|Nuxt.js; Angular|AngularJS; Svelte; jQuery
Redux|Redux Toolkit; Zustand; MobX; Webpack; Vite; Storybook; Figma; WebSockets|WebSocket
Node.js|NodeJS|Node; Express.js|Express|ExpressJS; NestJS|Nest.js; Django; Flask; FastAPI; Spring Boot; Laravel; Ruby on Rails|Rails; .NET|ASP.NET
REST APIs|REST API|RESTful APIs|RESTful API|RESTful|REST; GraphQL; gRPC
PostgreSQL|Postgres; MySQL; MongoDB|Mongo; Redis; SQLite; DynamoDB; Elasticsearch; Firebase; Supabase; SQL Server; Prisma; Kafka; RabbitMQ
AWS|Amazon Web Services; S3; EC2; Lambda; Azure; Google Cloud|GCP; Vercel; Docker; Kubernetes|K8s; Terraform; Ansible; Jenkins; GitHub Actions; GitLab CI; Linux; Nginx
CI/CD pipelines|CI/CD pipeline|CI/CD|CICD; Git; Jira
Jest; Vitest; Playwright; Cypress; Selenium; React Testing Library; JUnit; Pytest|PyTest
WordPress; WooCommerce; Shopify; BigCommerce; Salesforce; SAP; Tableau; Power BI; TensorFlow; PyTorch; LLM APIs|LLM API|LLMs|LLM
`;
const PRACTICES = `
Agile|Scrum|Kanban; Code reviews|code review|code reviewing; Microservices|microservice
Automated testing|unit tests|unit testing|unit, integration and end-to-end tests|integration tests|integration testing|end-to-end tests|end-to-end testing|automated tests|test automation
Authentication and authorization|authentication, authorization|authentication|authorization|OAuth
Web security; Accessibility|accessible|WCAG
`;
// Ordinary words or short names that count only with this capitalisation.
const EXACT_CASE = new Set(
  "JS TS Swift Rust Express Rails REST Node Flask Lambda Mongo Sass Vite Bash Nest.js SAP Figma LLM Azure Angular React Vue".split(
    " ",
  ),
);

const parse = (list: string) =>
  list
    .split(/[;\n]/)
    .map((entry) => entry.trim().split("|"))
    .filter(([name]) => name);
const PRACTICE_NAMES = new Set(parse(PRACTICES).map(([name]) => name));
const NAMES = new Map(
  [...parse(TOOLS), ...parse(PRACTICES)].flatMap((spellings) =>
    spellings.map((spelling) => [spelling.toLowerCase(), spellings[0]]),
  ),
);
const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}+#])(?:${[...parse(TOOLS), ...parse(PRACTICES)]
    .flat()
    // Longer names first, so "React Native" is not read as "React".
    .sort((a, b) => b.length - a.length)
    .map((spelling) => spelling.replace(/[.+*?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})(?![\\p{L}\\p{N}+#]|\\.\\p{L})`,
  "giu",
);
const EXACT = new Map(
  [...EXACT_CASE].map((word) => [word.toLowerCase(), word]),
);

type Found = { name: string; start: number; end: number };

/** Finds known names in one line, in order. */
export function findTerms(line: string): Found[] {
  return Array.from(line.matchAll(PATTERN), (match) => ({
    text: match[0],
    name: NAMES.get(match[0].toLowerCase()) ?? match[0],
    start: match.index,
    end: match.index + match[0].length,
  })).filter(({ text }) => {
    const exact = EXACT.get(text.toLowerCase());
    return !exact || text === exact || text === text.toUpperCase();
  });
}
/** Known names in a text, so "REST services" also counts as "REST APIs". */
export const findNames = (value: string) =>
  new Set(
    value
      .split("\n")
      .flatMap(findTerms)
      .map(({ name }) => name),
  );

const OPTIONAL =
  /\b(?:prefer(?:red|ably)?|nice[- ]to[- ]have|bonus|a plus|optional|desirable|desired|advantage(?:ous)?|good to have)\b/i;
const HEADING =
  /^(?:about|role|responsib|duties|require|must|what|who|key|core|your|skills|technical|minimum|basic|qualif|education|experience|benefit|we offer)/i;
const NOT_NEEDED = /\b(?:no|not)\b.*\b(?:required|needed|necessary)\b/i;
const BULLET = /^\s*(?:[-•●▪*–]|\d+[.)])\s/;

type Wanted = { names: string[]; priority: RequirementPriority };

/**
 * Lists the known names a job asks for. "Redux or Zustand" is one requirement
 * that either name meets; every other name is its own requirement.
 */
export function findJobRequirements(job: string): Wanted[] {
  const wanted = new Map<string, Wanted>();
  const either: Wanted[] = [];
  let optionalSection = false;
  for (const line of job.split("\n")) {
    const text = line.trim();
    if (!text) continue;
    const found = findTerms(text);
    // Only headings start or end a section of optional skills.
    if (!found.length && !BULLET.test(line) && text.length < 60) {
      if (OPTIONAL.test(text)) optionalSection = true;
      else if (HEADING.test(text) || text.endsWith(":"))
        optionalSection = false;
    }
    if (NOT_NEEDED.test(text)) continue;
    const priority =
      optionalSection || OPTIONAL.test(text) ? "preferred" : "required";
    for (let at = 0; at < found.length;) {
      let last = at;
      let alternatives = false;
      while (last + 1 < found.length) {
        const between = text
          .slice(found[last].end, found[last + 1].start)
          .trim()
          .toLowerCase();
        if (!/^(?:,|\/|,?\s*or)$/.test(between)) break;
        alternatives ||= between.endsWith("or");
        last++;
      }
      alternatives ||= /^,?\s*or (?:similar|equivalent|other|comparable)/i.test(
        text.slice(found[last].end),
      );
      const group = [
        ...new Set(found.slice(at, last + 1).map(({ name }) => name)),
      ];
      if (alternatives && group.length > 1) {
        either.push({ names: group, priority });
      } else {
        for (const name of group) {
          const known = wanted.get(name);
          if (!known || priority === "required")
            wanted.set(name, { names: [name], priority });
        }
      }
      at = last + 1;
    }
  }
  // A name offered as an alternative anywhere is not required on its own.
  for (const name of either.flatMap((group) => group.names))
    wanted.delete(name);
  return [...either, ...wanted.values()];
}

/**
 * Adds job requirements the model skipped, and merges alternatives into one
 * entry, so "PostgreSQL or MongoDB" is met by a resume that names either.
 */
export function completeRequirements(
  requirements: EvaluatedRequirement[],
  job: string,
  resume: string,
): EvaluatedRequirement[] {
  const inResume = findNames(resume);
  const evidenceFor = (name: string) =>
    resume
      .split("\n")
      .find((line) => findNames(line).has(name))
      ?.replace(/^[\s•●*-]+/, "")
      .trim()
      .slice(0, 500) ?? null;
  // The model files the same practice under different categories from run to
  // run. Experience has few entries, so one of them could move the score a lot.
  let list = requirements.map((item) => {
    const found = [...findNames(item.name)];
    return item.category === "experience" &&
      found.length > 0 &&
      found.every((name) => PRACTICE_NAMES.has(name))
      ? { ...item, category: "keywords" as const }
      : item;
  });
  let added = 0;

  for (const { names: wanted, priority } of findJobRequirements(job)) {
    const category: RequirementCategory = wanted.every((name) =>
      PRACTICE_NAMES.has(name),
    )
      ? "keywords"
      : "skills";
    // A practice may be part of a longer duty. A tool inside a longer duty,
    // such as "Deploy with Docker", still needs its own entry.
    const entries = list
      .filter(
        (item) =>
          category === "keywords" ||
          item.category === "skills" ||
          item.category === "keywords",
      )
      .map((item) => ({ item, found: findNames(item.name) }));
    const parts = entries
      .filter(
        ({ found }) =>
          found.size > 0 && [...found].every((name) => wanted.includes(name)),
      )
      .map(({ item }) => item);
    // Leave a single name the model already lists, or a wider entry.
    if (
      entries.some(
        ({ item, found }) =>
          wanted.every((name) => found.has(name)) &&
          (wanted.length === 1 || !parts.includes(item)),
      )
    )
      continue;
    const met = wanted.find((name) => inResume.has(name));
    const best =
      parts.find((item) => item.status === "matched") ??
      (met ? undefined : parts.find((item) => item.status === "partial"));
    list = list.filter((item) => !parts.includes(item));
    list.push({
      id: `job-${++added}`,
      category,
      name:
        wanted.length > 1
          ? `${wanted.slice(0, -1).join(", ")} or ${wanted.at(-1)}`
          : wanted[0],
      priority: parts.some((item) => item.priority === "required")
        ? "required"
        : priority,
      status: best?.status ?? (met ? "matched" : "not_evidenced"),
      evidence: best?.evidence ?? (met ? evidenceFor(met) : null),
      reason:
        best?.reason ??
        (met
          ? `The resume names ${met}.`
          : `The resume does not mention ${wanted.length > 1 ? "any of these" : wanted[0]}.`),
      evidenceVerified: true,
    });
  }
  return list;
}
