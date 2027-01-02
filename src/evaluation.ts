import { stories } from "./data";

export const criteria = [
  { id: "clarity", category: "quality", label: "Clarity of the User Story", max: 1 },
  { id: "role", category: "quality", label: "Correct User Role and Requirement", max: 1 },
  { id: "businessValue", category: "quality", label: "Business Value and Expected Benefit", max: 1 },
  { id: "businessImportance", category: "importance", label: "Business Importance", max: 1 },
  { id: "technicalImportance", category: "importance", label: "Technical and Functional Importance, Dependencies and Project Impact", max: 1 },
  { id: "completeness", category: "acceptance", label: "Completeness of Acceptance Criteria", max: 1.5 },
  { id: "testability", category: "acceptance", label: "Clarity and Testability", max: 1.5 },
  { id: "normalCoverage", category: "acceptance", label: "Coverage of Normal Scenarios", max: 1 },
  { id: "edgeCoverage", category: "acceptance", label: "Coverage of Edge Cases and Failure Scenarios", max: 1 },
] as const;

export type CriterionId = typeof criteria[number]["id"];
export type CategoryId = "quality" | "importance" | "acceptance";
export type CriterionScore = { id: CriterionId; awarded: number; comment: string };
export type EvaluationRecord = {
  storyId: string;
  totalPossible: 10;
  criteria: CriterionScore[];
  categoryTotals: Record<CategoryId, number>;
  overallScore: number;
  status: "suggested" | "reviewed";
  evaluatedAt: string | null;
  evaluationSource: string;
};
export type Story = typeof stories[number];
export type Records = Record<string, EvaluationRecord>;

const roleFromStatement = (statement: string) => statement.match(/^As a (.*?), I want/)?.[1] ?? "the stated user";
const benefitFromStatement = (statement: string) => statement.split("so that ")[1]?.replace(/\.$/, "") ?? "";
const expectedResult = (acceptance: string) => acceptance.match(/then (.*)\.$/i)?.[1] ?? acceptance;
const round = (value: number) => Math.round(value * 10) / 10;

function suggestedMark(story: Story, id: CriterionId): number {
  switch (id) {
    case "clarity":
      return /^As a .+, I want .+, so that .+\.$/.test(story.statement) ? 1 : 0.5;
    case "role":
      return roleFromStatement(story.statement).includes(" or ") ? 0.5 : 1;
    case "businessValue":
      return benefitFromStatement(story.statement).length >= 30 ? 1 : 0.5;
    case "businessImportance":
      return story.priority === "High" ? 1 : 0.5;
    case "technicalImportance":
      return story.deps.length > 0 && story.reqs.length >= 2 ? 1 : 0.5;
    case "completeness":
      return story.reqs.length > 1 && /given .+, when .+, then /i.test(story.ac) ? 0.5 : 0;
    case "testability":
      return /\b(?:exactly|only|unique|unchanged|once|zero|equals?|matches?|identical)\b/i.test(expectedResult(story.ac)) ? 1.5 : 1;
    case "normalCoverage":
      return /given .+, when .+, then /i.test(story.ac) ? 1 : 0.5;
    case "edgeCoverage":
      return 0.5;
  }
}

function suggestedComment(story: Story, id: CriterionId): string {
  switch (id) {
    case "clarity":
      return /^As a .+, I want .+, so that .+\.$/.test(story.statement)
        ? "The statement identifies an actor, a requested outcome, and a benefit."
        : "The statement needs a clearer actor, requested outcome, or benefit.";
    case "role":
      return roleFromStatement(story.statement).includes(" or ")
        ? `The role "${roleFromStatement(story.statement)}" combines user types; clarify who owns this need.`
        : `The role is stated as "${roleFromStatement(story.statement)}".`;
    case "businessValue":
      return benefitFromStatement(story.statement).length >= 30
        ? `The benefit is stated: "${benefitFromStatement(story.statement)}".`
        : "The benefit is brief; clarify the measurable or user-facing outcome.";
    case "businessImportance":
      return `${story.priority} is the existing proposed priority; confirm business impact with the team.`;
    case "technicalImportance":
      return story.deps.length
        ? `Depends on ${story.deps.join(", ")}; the impact is identifiable, but technical constraints are not detailed.`
        : "No story dependencies are listed; clarify affected components or downstream impact.";
    case "completeness":
      return `There are ${story.reqs.length} functional requirements but only one Given/When/Then criterion; add criteria that cover the separate rules and outcomes.`;
    case "testability":
      return `The expected result is "${expectedResult(story.ac)}"; add precise boundary values or observable response details where needed.`;
    case "normalCoverage":
      return "A normal Given/When/Then scenario is described.";
    case "edgeCoverage":
      return `The edge case "${story.edge}" is named, but its expected system behavior is not specified.`;
  }
}

export function recalculateRecord(record: EvaluationRecord): EvaluationRecord {
  const categoryTotals: Record<CategoryId, number> = { quality: 0, importance: 0, acceptance: 0 };
  for (const score of record.criteria) {
    const definition = criteria.find((item) => item.id === score.id);
    if (definition) categoryTotals[definition.category] += score.awarded;
  }
  categoryTotals.quality = round(categoryTotals.quality);
  categoryTotals.importance = round(categoryTotals.importance);
  categoryTotals.acceptance = round(categoryTotals.acceptance);
  return {
    ...record,
    totalPossible: 10,
    categoryTotals,
    overallScore: round(categoryTotals.quality + categoryTotals.importance + categoryTotals.acceptance),
  };
}

export const suggestedRecords: Records = Object.fromEntries(stories.map((story) => [
  story.id,
  recalculateRecord({
    storyId: story.id,
    totalPossible: 10,
    criteria: criteria.map((criterion) => ({
      id: criterion.id,
      awarded: suggestedMark(story, criterion.id),
      comment: suggestedComment(story, criterion.id),
    })),
    categoryTotals: { quality: 0, importance: 0, acceptance: 0 },
    overallScore: 0,
    status: "suggested",
    evaluatedAt: null,
    evaluationSource: "AI-Suggested Evaluation – Pending Team Review",
  }),
]));

export const scoreBand = (score: number) => score >= 9 ? "Excellent"
  : score >= 8 ? "Very Good"
    : score >= 7 ? "Good"
      : score >= 6 ? "Satisfactory"
        : "Needs Improvement";

export function validateStoredRecord(value: unknown, storyId: string): EvaluationRecord | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Partial<EvaluationRecord>;
  if (record.storyId !== storyId || !Array.isArray(record.criteria)) return null;
  const normalized: CriterionScore[] = [];
  for (const definition of criteria) {
    const score = record.criteria.find((item) => item?.id === definition.id);
    if (!score || !Number.isFinite(score.awarded) || score.awarded < 0 || score.awarded > definition.max
      || !Number.isInteger(score.awarded * 2) || typeof score.comment !== "string") return null;
    normalized.push({ id: definition.id, awarded: score.awarded, comment: score.comment });
  }
  if (record.status !== "suggested" && record.status !== "reviewed") return null;
  if (record.evaluatedAt !== null && typeof record.evaluatedAt !== "string") return null;
  if (typeof record.evaluationSource !== "string") return null;
  return recalculateRecord({
    ...suggestedRecords[storyId],
    ...record,
    storyId,
    totalPossible: 10,
    criteria: normalized,
  } as EvaluationRecord);
}

export function createEvaluationSummary(record: EvaluationRecord) {
  const strengths = record.criteria
    .filter((score) => score.awarded === (criteria.find((item) => item.id === score.id)?.max ?? 0))
    .map((score) => criteria.find((item) => item.id === score.id)!.label);
  const improvements = record.criteria
    .filter((score) => score.awarded < (criteria.find((item) => item.id === score.id)?.max ?? 0))
    .map((score) => ({ label: criteria.find((item) => item.id === score.id)!.label, comment: score.comment }));
  const suggestions = improvements.slice(0, 3).map((item) => `Improve ${item.label.toLowerCase()}: ${item.comment}`);
  return { strengths, improvements, suggestions };
}

export const categoryInfo: Record<CategoryId, { label: string; max: number }> = {
  quality: { label: "User Story Quality", max: 3 },
  importance: { label: "Importance Level", max: 2 },
  acceptance: { label: "Acceptance Criteria", max: 5 },
};
