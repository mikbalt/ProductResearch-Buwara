import type { AnswerValue, Question } from "./types";

/** Lowest, median and highest of the given numbers, or null when there are none. */
export function numberSummary(values: number[]) {
  if (values.length === 0) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return { count: sorted.length, min: sorted[0], median, max: sorted[sorted.length - 1] };
}

/** One bar per option (choice, checkbox) or per point (1-5 scale), zeroes included. */
export function countAnswers(question: Pick<Question, "type" | "options">, values: AnswerValue[]) {
  const labels = question.type === "scale" ? ["1", "2", "3", "4", "5"] : question.options;
  const picked = values.flat().map(String);
  return labels.map((label) => ({ label, count: picked.filter((v) => v === label).length }));
}
