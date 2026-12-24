"use client";

import { useState } from "react";
import { QUESTION_TYPES, hasOptions, type Question, type QuestionType } from "@/lib/types";

export function QuestionForm({
  action,
  question,
}: {
  action: (formData: FormData) => Promise<void>;
  question?: Question;
}) {
  const [type, setType] = useState<QuestionType>(question?.type ?? "choice");
  return (
    <form action={action} className="stack">
      <label className="stack">
        Question
        <input name="prompt" required maxLength={500} defaultValue={question?.prompt} />
      </label>
      <label className="stack">
        Type
        <select name="type" value={type} onChange={(e) => setType(e.target.value as QuestionType)}>
          {Object.entries(QUESTION_TYPES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {hasOptions(type) && (
        <label className="stack">
          Options, one per line
          <textarea name="options" rows={4} required defaultValue={question?.options.join("\n")} />
        </label>
      )}
      <label className="option">
        <input type="checkbox" name="required" defaultChecked={question?.required ?? true} />
        Required
      </label>
      <button>{question ? "Save question" : "Add question"}</button>
    </form>
  );
}
