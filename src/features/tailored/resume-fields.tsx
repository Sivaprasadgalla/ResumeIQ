"use client";
import { Button, Textarea } from "@/components/ui/primitives";
import {
  SECTION_HEADINGS,
  type ResumeEntry,
  type TailoredResume,
} from "@/schemas/tailored-resume";

const EMPTY_ENTRY: ResumeEntry = {
  title: "",
  organization: "",
  location: "",
  dates: "",
  bullets: [],
};
const ENTRY_FIELDS = [
  ["title", "Title"],
  ["organization", "Organisation"],
  ["location", "Location"],
  ["dates", "Dates"],
] as const;

/** Edits a list as one item per line. */
function Lines({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <label>
      {label}
      <Textarea
        rows={Math.min(12, Math.max(2, value.length + 1))}
        value={value.join("\n")}
        onChange={(e) => onChange(e.target.value.split("\n"))}
      />
    </label>
  );
}

export function ResumeFields({
  resume,
  disabled,
  onChange,
}: {
  resume: TailoredResume;
  disabled: boolean;
  onChange: (resume: TailoredResume) => void;
}) {
  const patch = (part: Partial<TailoredResume>) =>
    onChange({ ...resume, ...part });
  const setEntries = (index: number, entries: ResumeEntry[]) =>
    patch({
      sections: resume.sections.map((section, i) =>
        i === index ? { ...section, entries } : section,
      ),
    });

  return (
    <fieldset disabled={disabled} className="tool-card resume-fields">
      <legend className="sr-only">Tailored resume content</legend>
      <div className="tool-fields">
        <label>
          Full name
          <input
            value={resume.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <label>
          Headline
          <input
            value={resume.headline}
            onChange={(e) => patch({ headline: e.target.value })}
          />
        </label>
      </div>
      <label>
        Contact details
        <input
          value={resume.contact}
          onChange={(e) => patch({ contact: e.target.value })}
        />
      </label>
      <label>
        Summary
        <Textarea
          rows={4}
          value={resume.summary}
          onChange={(e) => patch({ summary: e.target.value })}
        />
      </label>
      <Lines
        label="Skills, one group per line"
        value={resume.skills}
        onChange={(skills) => patch({ skills })}
      />
      {resume.sections.map((section, index) => {
        const heading = SECTION_HEADINGS[section.kind];
        return (
          <section
            key={section.kind}
            className="resume-section"
            aria-label={heading}
          >
            <h3>{heading}</h3>
            {section.entries.map((entry, position) => {
              const update = (part: Partial<ResumeEntry>) =>
                setEntries(
                  index,
                  section.entries.map((item, i) =>
                    i === position ? { ...item, ...part } : item,
                  ),
                );
              return (
                <div
                  key={position}
                  role="group"
                  aria-label={`${heading} ${position + 1}`}
                  className="resume-entry"
                >
                  <div className="tool-fields">
                    {ENTRY_FIELDS.map(([field, label]) => (
                      <label key={field}>
                        {label}
                        <input
                          value={entry[field]}
                          onChange={(e) => update({ [field]: e.target.value })}
                        />
                      </label>
                    ))}
                  </div>
                  <Lines
                    label="Bullet points, one per line"
                    value={entry.bullets}
                    onChange={(bullets) => update({ bullets })}
                  />
                  <div className="actions">
                    <Button
                      type="button"
                      aria-label={`Remove ${entry.title || "entry"} from ${heading}`}
                      onClick={() => {
                        if (confirm("Remove this entry?"))
                          setEntries(
                            index,
                            section.entries.filter((_, i) => i !== position),
                          );
                      }}
                    >
                      Remove entry
                    </Button>
                  </div>
                </div>
              );
            })}
            <div className="actions">
              <Button
                type="button"
                aria-label={`Add entry to ${heading}`}
                onClick={() =>
                  setEntries(index, [...section.entries, EMPTY_ENTRY])
                }
              >
                Add entry
              </Button>
            </div>
          </section>
        );
      })}
    </fieldset>
  );
}
