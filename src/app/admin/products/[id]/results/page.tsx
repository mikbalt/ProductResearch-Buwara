import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart } from "@/components/bar-chart";
import { ConfirmButton } from "@/components/confirm-button";
import { formatNumber } from "@/lib/number";
import { countAnswers, numberSummary } from "@/lib/stats";
import { requireAdmin } from "@/lib/supabase/server";
import { DECISIONS, type AnswerValue, type Decision, type Question } from "@/lib/types";
import { deleteResponse, setDecision } from "../../../actions";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

type Response = {
  id: string;
  name: string | null;
  created_at: string;
  answers: { question_id: string; value: AnswerValue }[];
};

const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});
const show = (value: AnswerValue | undefined) =>
  value === undefined ? "—" : typeof value === "number" ? formatNumber(value) : [value].flat().join(", ");

export default async function Results({ params, searchParams }: Props) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const supabase = await requireAdmin();
  const [productResult, responsesResult] = await Promise.all([
    supabase
      .from("products")
      .select("name, product_decisions(decision), questions(*)")
      .eq("id", id)
      .order("position", { referencedTable: "questions" })
      .maybeSingle(),
    supabase
      .from("responses")
      .select("id, name, created_at, answers(question_id, value)")
      .eq("product_id", id)
      .order("created_at"),
  ]);
  const product = productResult.data;
  if (!product) notFound();
  if (responsesResult.error) throw new Error(responsesResult.error.message);

  const decision = (product.product_decisions as unknown as { decision: Decision } | null)?.decision ?? "research";
  const questions = product.questions as Question[];
  const responses = responsesResult.data as Response[];
  const answersTo = (questionId: string) =>
    responses.flatMap((r) => r.answers.filter((a) => a.question_id === questionId).map((a) => a.value));

  return (
    <>
      <h1>{product.name}: results</h1>
      <p>
        <Link href={`/admin/products/${id}`}>Edit product</Link>
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <section className="card">
        <p>
          <span className="figure">{responses.length}</span> {responses.length === 1 ? "respondent" : "respondents"}
        </p>
        <form action={setDecision.bind(null, id)} className="row">
          <label className="row">
            Decision
            <select key={decision} name="decision" defaultValue={decision}>
              {Object.entries(DECISIONS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button>Save decision</button>
        </form>
      </section>

      {responses.length === 0 && <p>No answers yet.</p>}

      {responses.length > 0 &&
        questions.map((question) => {
          const values = answersTo(question.id);
          const summary = question.type === "number" ? numberSummary(values as number[]) : null;
          return (
            <section key={question.id} className="card">
              <h2>{question.prompt}</h2>
              <p className="hint">
                {values.length} of {responses.length} answered
              </p>
              {question.type === "text" && (
                <ul>
                  {values.map((value, index) => (
                    <li key={index} className="prewrap">
                      {String(value)}
                    </li>
                  ))}
                </ul>
              )}
              {summary && (
                <>
                  <dl className="summary">
                    {(
                      [
                        ["Lowest", summary.min],
                        ["Median", summary.median],
                        ["Highest", summary.max],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{formatNumber(value)}</dd>
                      </div>
                    ))}
                  </dl>
                  {/* One bar per distinct answer: at this scale that is the honest distribution. */}
                  <BarChart
                    bars={[...new Set(values as number[])]
                      .sort((a, b) => a - b)
                      .map((n) => ({ label: formatNumber(n), count: values.filter((v) => v === n).length }))}
                  />
                </>
              )}
              {question.type !== "text" && question.type !== "number" && (
                <BarChart bars={countAnswers(question, values)} />
              )}
            </section>
          );
        })}

      {responses.length > 0 && (
        <section className="card">
          <h2>Individual responses</h2>
          {responses.map((response, index) => (
            <details key={response.id}>
              <summary>
                #{index + 1} {response.name ?? "Anonymous"}, {when.format(new Date(response.created_at))}
              </summary>
              <dl>
                {questions.map((question) => (
                  <div key={question.id}>
                    <dt>{question.prompt}</dt>
                    <dd className="prewrap">
                      {show(response.answers.find((a) => a.question_id === question.id)?.value)}
                    </dd>
                  </div>
                ))}
              </dl>
              <form action={deleteResponse.bind(null, id, response.id)}>
                <ConfirmButton message={`Delete response #${index + 1}? This cannot be undone.`}>
                  Delete response
                </ConfirmButton>
              </form>
            </details>
          ))}
        </section>
      )}
    </>
  );
}
