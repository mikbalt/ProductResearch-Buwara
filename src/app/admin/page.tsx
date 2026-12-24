import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/server";
import { DECISIONS, type Decision } from "@/lib/types";
import { createProduct, setSurveyOpen } from "./actions";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await requireAdmin();
  const { data: products, error: loadError } = await supabase
    .from("products")
    .select("id, slug, name, survey_open, product_decisions(decision), responses(count)")
    .order("created_at", { ascending: false });
  if (loadError) throw new Error(loadError.message);

  return (
    <>
      <h1>Products</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ul className="stack list">
        {products.map((product) => {
          // One-to-one embeds come back as an object; the client's types cannot know that.
          const row = product.product_decisions as unknown as { decision: Decision } | null;
          const respondents = product.responses[0]?.count ?? 0;
          return (
            <li key={product.id} className="card">
              <h2>{product.name}</h2>
              <p>
                <span className="badge">{product.survey_open ? "Survey open" : "Survey closed"}</span>{" "}
                <span className="badge">Decision: {DECISIONS[row?.decision ?? "research"]}</span>{" "}
                {respondents} {respondents === 1 ? "respondent" : "respondents"}
              </p>
              <div className="row">
                <form action={setSurveyOpen.bind(null, product.id, !product.survey_open, "/admin")}>
                  <button className="secondary">{product.survey_open ? "Close survey" : "Open survey"}</button>
                </form>
                <Link href={`/admin/products/${product.id}`}>Edit</Link>
                <Link href={`/admin/products/${product.id}/results`}>Results</Link>
                <Link href={`/s/${product.slug}`}>Survey page</Link>
              </div>
            </li>
          );
        })}
      </ul>
      <section className="card">
        <h2>New product</h2>
        <form action={createProduct} className="stack">
          <label className="stack">
            Name
            <input name="name" required maxLength={120} />
          </label>
          <label className="stack">
            Description
            <textarea name="description" rows={4} maxLength={5000} />
          </label>
          <button>Create product</button>
        </form>
      </section>
    </>
  );
}
