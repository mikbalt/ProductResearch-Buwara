"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { slugify } from "@/lib/slug";
import { requireAdmin } from "@/lib/supabase/server";
import { DECISIONS, QUESTION_TYPES, hasOptions, type Decision, type QuestionType } from "@/lib/types";

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

/** Show the database's message on the page the action came from; otherwise refresh it. */
function finish(path: string, error: { message: string } | null): void {
  if (error) redirect(`${path}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin", "layout");
  redirect(path);
}

export async function createProduct(formData: FormData) {
  const supabase = await requireAdmin();
  const name = text(formData, "name");
  const description = text(formData, "description");
  const insert = (slug: string) =>
    supabase.from("products").insert({ slug, name, description }).select("id").single();

  let result = await insert(slugify(name));
  // 23505: another product already has this link.
  if (result.error?.code === "23505") result = await insert(`${slugify(name)}-${randomUUID().slice(0, 6)}`);
  if (result.error) finish("/admin", result.error);
  else redirect(`/admin/products/${result.data.id}`);
}

export async function updateProduct(id: string, formData: FormData) {
  const supabase = await requireAdmin();
  const { error } = await supabase
    .from("products")
    .update({ name: text(formData, "name"), description: text(formData, "description") })
    .eq("id", id);
  finish(`/admin/products/${id}`, error);
}

export async function setSurveyOpen(id: string, open: boolean, returnTo: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from("products").update({ survey_open: open }).eq("id", id);
  finish(returnTo, error);
}

export async function setDecision(id: string, formData: FormData) {
  const supabase = await requireAdmin();
  const decision = text(formData, "decision") as Decision;
  if (!(decision in DECISIONS)) return;
  const { error } = await supabase.from("product_decisions").upsert({ product_id: id, decision });
  finish(`/admin/products/${id}/results`, error);
}

export async function deleteResponse(productId: string, responseId: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from("responses").delete().eq("id", responseId);
  finish(`/admin/products/${productId}/results`, error);
}

export async function deleteImage(productId: string, imageId: string, path: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from("product_images").delete().eq("id", imageId);
  if (!error) await supabase.storage.from("product-images").remove([path]);
  finish(`/admin/products/${productId}`, error);
}

/** Adds a question, or edits `questionId` when given. */
export async function saveQuestion(productId: string, questionId: string | null, formData: FormData) {
  const supabase = await requireAdmin();
  const type = text(formData, "type") as QuestionType;
  if (!(type in QUESTION_TYPES)) return;
  const fields = {
    type,
    prompt: text(formData, "prompt"),
    required: formData.has("required"),
    options: hasOptions(type)
      ? [...new Set(text(formData, "options").split("\n").map((o) => o.trim()).filter(Boolean))]
      : [],
  };
  const path = `/admin/products/${productId}`;
  if (hasOptions(type) && fields.options.length < 2) {
    finish(path, { message: "Give at least two different options, one per line." });
  }

  if (questionId) {
    const { error } = await supabase.from("questions").update(fields).eq("id", questionId);
    finish(path, error);
  } else {
    const last = await supabase
      .from("questions")
      .select("position")
      .eq("product_id", productId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await supabase
      .from("questions")
      .insert({ ...fields, product_id: productId, position: (last.data?.position ?? -1) + 1 });
    finish(path, error);
  }
}

export async function moveQuestion(productId: string, questionId: string, delta: -1 | 1) {
  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("move_question", { p_question_id: questionId, p_delta: delta });
  finish(`/admin/products/${productId}`, error);
}

export async function deleteQuestion(productId: string, questionId: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from("questions").delete().eq("id", questionId);
  finish(`/admin/products/${productId}`, error);
}
