"use client";

import { useState, type FormEvent } from "react";
import { formatNumber, parseNumber } from "@/lib/number";
import { browserSupabase } from "@/lib/supabase/client";
import type { AnswerValue, Question } from "@/lib/types";

/** Unanswered questions are left out; the database decides what is valid. */
function readAnswers(data: FormData, questions: Question[]) {
  const answers: Record<string, AnswerValue> = {};
  for (const { id, type } of questions) {
    const values = data.getAll(id).map(String).filter((v) => v.trim() !== "");
    if (values.length === 0) continue;
    if (type === "checkbox") answers[id] = values;
    else if (type === "scale") answers[id] = Number(values[0]);
    // An unreadable number is sent as typed, so the database rejects it.
    else if (type === "number") answers[id] = parseNumber(values[0]) ?? values[0];
    else answers[id] = values[0];
  }
  return answers;
}

export function SurveyForm({ slug, questions }: { slug: string; questions: Question[] }) {
  const [state, setState] = useState<"editing" | "sending" | "sent">("editing");
  const [error, setError] = useState("");

  // onSubmit rather than a form action, so a rejected answer never clears the form.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setState("sending");
    setError("");
    const { error } = await browserSupabase().rpc("submit_response", {
      p_slug: slug,
      p_name: String(data.get("name") ?? ""),
      p_answers: readAnswers(data, questions),
    });
    if (error) setError(error.message);
    setState(error ? "editing" : "sent");
  }

  if (state === "sent") {
    return (
      <p className="notice" role="status">
        Thank you. Your answers have been saved.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="stack">
      {questions.map((question) => (
        <fieldset key={question.id}>
          <legend>
            {question.prompt}
            {question.required && <span className="hint"> (required)</span>}
          </legend>
          <Answer question={question} />
        </fieldset>
      ))}
      <label className="stack">
        Your name (optional, leave blank to stay anonymous)
        <input name="name" maxLength={100} autoComplete="name" />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send answers"}</button>
    </form>
  );
}

function Answer({ question: { id, type, options, required, prompt } }: { question: Question }) {
  switch (type) {
    case "choice":
    case "checkbox":
      return options.map((option) => (
        <label key={option} className="option">
          {/* A required checkbox group cannot be expressed in HTML; the database checks it. */}
          <input
            type={type === "choice" ? "radio" : "checkbox"}
            name={id}
            value={option}
            required={required && type === "choice"}
          />
          {option}
        </label>
      ));
    case "scale":
      return (
        <div className="scale">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n}>
              <input type="radio" name={id} value={n} required={required} />
              {n}
            </label>
          ))}
        </div>
      );
    case "number":
      return <NumberAnswer name={id} required={required} label={prompt} />;
    case "text":
      return <textarea name={id} rows={3} maxLength={2000} required={required} aria-label={prompt} />;
  }
}

// Not type="number": browsers read "25.000" there as 25.
function NumberAnswer({ name, required, label }: { name: string; required: boolean; label: string }) {
  const [text, setText] = useState("");
  const value = parseNumber(text);
  return (
    <>
      <input
        name={name}
        inputMode="decimal"
        autoComplete="off"
        required={required}
        aria-label={label}
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          const unreadable = next.trim() !== "" && parseNumber(next) === null;
          event.target.setCustomValidity(unreadable ? "Write a number like 25000, 25.000 or 25,5." : "");
          setText(next);
        }}
      />
      <span className="hint" aria-live="polite">
        {value !== null
          ? `Read as ${formatNumber(value)}`
          : text.trim() && "Use a dot for thousands and a comma for decimals, for example 25.000 or 25,5."}
      </span>
    </>
  );
}
