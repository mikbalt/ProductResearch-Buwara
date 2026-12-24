export const QUESTION_TYPES = {
  choice: "Multiple choice",
  checkbox: "Checkboxes",
  scale: "Scale 1–5",
  text: "Text",
  number: "Number",
} as const;

export type QuestionType = keyof typeof QUESTION_TYPES;

export const hasOptions = (type: QuestionType) => type === "choice" || type === "checkbox";

export const DECISIONS = { research: "Research", go: "Go", stopped: "Stopped" } as const;

export type Decision = keyof typeof DECISIONS;

export type Question = {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  required: boolean;
};

export type AnswerValue = string | number | string[];

export type Survey = {
  name: string;
  description: string;
  survey_open: boolean;
  images: string[];
  questions: Question[];
};

export const MAX_IMAGES = 5;
