import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { localSupabase } from "./supabase-env";

const { url, anonKey, serviceKey } = localSupabase();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, serviceKey, options);
const anon = createClient(url, anonKey, options);
let admin: SupabaseClient;
let outsider: SupabaseClient; // signed in, but not an admin

const run = randomUUID().slice(0, 8);
const userIds: string[] = [];
const productIds: string[] = [];

async function signedInUser(label: string, isAdmin: boolean) {
  const email = `${label}-${run}@example.test`;
  const password = randomUUID();
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  userIds.push(data.user.id);
  if (isAdmin) {
    const res = await service.from("admins").insert({ user_id: data.user.id });
    if (res.error) throw res.error;
  }
  const client = createClient(url, anonKey, options);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return client;
}

/** A product with one question of each type, created through the admin's own session. */
async function makeProduct({ open = true } = {}) {
  const slug = `t-${run}-${randomUUID().slice(0, 6)}`;
  const product = await admin
    .from("products")
    .insert({ slug, name: slug, description: "d", survey_open: open })
    .select()
    .single();
  if (product.error) throw product.error;
  productIds.push(product.data.id);
  const specs = [
    { type: "choice", prompt: "Buy?", options: ["Yes", "No"], required: true },
    { type: "checkbox", prompt: "Colours?", options: ["Red", "Blue"], required: false },
    { type: "scale", prompt: "Interest?", options: [], required: false },
    { type: "text", prompt: "Why?", options: [], required: false },
    { type: "number", prompt: "Price?", options: [], required: false },
  ];
  const questions = await admin
    .from("questions")
    .insert(specs.map((q, position) => ({ ...q, position, product_id: product.data.id })))
    .select()
    .order("position");
  if (questions.error) throw questions.error;
  const [choice, checkbox, scale, text, number] = questions.data.map((q) => q.id as string);
  return { id: product.data.id as string, slug, q: { choice, checkbox, scale, text, number } };
}

const submit = (client: SupabaseClient, slug: string, answers: Record<string, unknown>, name: string | null = null) =>
  client.rpc("submit_response", { p_slug: slug, p_name: name, p_answers: answers });

const count = async (table: string, column: string, value: string) => {
  const res = await service.from(table).select("*", { count: "exact", head: true }).eq(column, value);
  if (res.error) throw res.error;
  return res.count;
};

const responseId = async (productId: string) => {
  const res = await service.from("responses").select("id").eq("product_id", productId).single();
  if (res.error) throw res.error;
  return res.data.id as string;
};

let answered: Awaited<ReturnType<typeof makeProduct>>;

beforeAll(async () => {
  admin = await signedInUser("admin", true);
  outsider = await signedInUser("outsider", false);
  answered = await makeProduct();
  const res = await submit(anon, answered.slug, { [answered.q.choice]: "Yes" }, "Sari");
  if (res.error) throw res.error;
});

afterAll(async () => {
  await service.from("app_settings").update({ collage_public: true }).eq("id", true);
  if (productIds.length) await service.from("products").delete().in("id", productIds);
  for (const id of userIds) await service.auth.admin.deleteUser(id);
});

describe.each([
  ["anonymous visitor", () => anon],
  ["signed-in non-admin", () => outsider],
])("%s", (_label, client) => {
  it.each(["responses", "answers", "product_decisions", "admins"])("reads nothing from %s", async (table) => {
    const res = await client().from(table).select("*");
    expect(res.data ?? []).toEqual([]);
  });

  it("cannot create, change or delete a product", async () => {
    const created = await client().from("products").insert({ slug: `x-${randomUUID()}`, name: "x" });
    expect(created.error).not.toBeNull();
    await client().from("products").update({ name: "hacked", survey_open: false }).eq("id", answered.id);
    await client().from("products").delete().eq("id", answered.id);
    const after = await service.from("products").select("name, survey_open").eq("id", answered.id).single();
    expect(after.data).toEqual({ name: answered.slug, survey_open: true });
  });

  it("cannot delete a response", async () => {
    await client().from("responses").delete().eq("id", (await responseId(answered.id)));
    expect(await count("responses", "product_id", answered.id)).toBe(1);
  });

  it("cannot change questions", async () => {
    const { id, q } = await makeProduct();
    await client().from("questions").update({ prompt: "hacked" }).eq("id", q.choice);
    await client().from("questions").delete().eq("id", q.text);
    const added = await client().from("questions").insert({ product_id: id, type: "text", prompt: "x", position: 9 });
    expect(added.error).not.toBeNull();
    expect(await count("questions", "product_id", id)).toBe(5);
    const after = await service.from("questions").select("prompt").eq("id", q.choice).single();
    expect(after.data?.prompt).toBe("Buy?");
  });

  it("cannot write responses or answers directly, bypassing validation", async () => {
    const res = await client().from("responses").insert({ product_id: answered.id });
    expect(res.error).not.toBeNull();
    const ans = await client()
      .from("answers")
      .insert({ response_id: randomUUID(), question_id: answered.q.text, value: "x" });
    expect(ans.error).not.toBeNull();
  });

  it("cannot flip the collage switch or make itself admin", async () => {
    await client().from("app_settings").update({ collage_public: false }).eq("id", true);
    const setting = await service.from("app_settings").select("collage_public").single();
    expect(setting.data?.collage_public).toBe(true);
    const res = await client().from("admins").insert({ user_id: userIds[1] });
    expect(res.error).not.toBeNull();
  });

  it("cannot upload product images", async () => {
    const res = await client()
      .storage.from("product-images")
      .upload(`${answered.id}/${randomUUID()}.png`, new Blob(["x"], { type: "image/png" }));
    expect(res.error).not.toBeNull();
  });
});

describe("admin", () => {
  it("reads responses and answers", async () => {
    const res = await admin.from("responses").select("name, answers(value)").eq("product_id", answered.id);
    expect(res.data).toEqual([{ name: "Sari", answers: [{ value: "Yes" }] }]);
  });

  it("cannot store an over-long text even by writing the table directly", async () => {
    const p = await makeProduct();
    const response = await service.from("responses").insert({ product_id: p.id }).select("id").single();
    const res = await service
      .from("answers")
      .insert({ response_id: response.data!.id, question_id: p.q.text, value: "x".repeat(2001) });
    expect(res.error?.message).toMatch(/answers_value_size/);
  });

  it("deletes a single response, and questions unlock once none are left", async () => {
    const p = await makeProduct();
    for (const name of ["first", "second"]) {
      expect((await submit(anon, p.slug, { [p.q.choice]: "Yes" }, name)).error).toBeNull();
    }
    const rows = await admin.from("responses").select("id").eq("product_id", p.id).order("created_at");
    const [first, second] = rows.data!.map((r) => r.id as string);
    const edit = () => admin.from("questions").update({ prompt: "changed" }).eq("id", p.q.choice);

    expect((await admin.from("responses").delete().eq("id", first)).error).toBeNull();
    expect(await count("responses", "product_id", p.id)).toBe(1);
    expect(await count("answers", "response_id", first)).toBe(0);
    expect((await edit()).error?.message).toMatch(/locked/);

    expect((await admin.from("responses").delete().eq("id", second)).error).toBeNull();
    expect((await edit()).error).toBeNull();
  });

  it("sets a decision", async () => {
    const res = await admin.from("product_decisions").upsert({ product_id: answered.id, decision: "go" });
    expect(res.error).toBeNull();
  });

  it("uploads and removes a product image", async () => {
    const path = `${answered.id}/${randomUUID()}.png`;
    const bucket = admin.storage.from("product-images");
    expect((await bucket.upload(path, new Blob(["x"], { type: "image/png" }))).error).toBeNull();
    expect((await bucket.remove([path])).data).toHaveLength(1);
  });

  it("cannot give a product a sixth image", async () => {
    const { id } = await makeProduct();
    const row = (position: number) => ({ product_id: id, path: `${id}/${position}.png`, position });
    expect((await admin.from("product_images").insert([0, 1, 2, 3, 4].map(row))).error).toBeNull();
    expect((await admin.from("product_images").insert(row(5))).error?.message).toMatch(/5 images/);
  });

  it("reorders questions while there are no answers", async () => {
    const { id, q } = await makeProduct();
    expect((await admin.rpc("move_question", { p_question_id: q.checkbox, p_delta: -1 })).error).toBeNull();
    const res = await admin.from("questions").select("id").eq("product_id", id).order("position");
    expect(res.data?.map((r) => r.id)).toEqual([q.checkbox, q.choice, q.scale, q.text, q.number]);
  });

  it("cannot add, edit, reorder or delete questions once answers exist", async () => {
    const { id, q } = answered;
    const attempts = [
      admin.from("questions").insert({ product_id: id, type: "text", prompt: "late", position: 9 }),
      admin.from("questions").update({ prompt: "changed" }).eq("id", q.choice),
      admin.from("questions").delete().eq("id", q.text),
      admin.rpc("move_question", { p_question_id: q.checkbox, p_delta: -1 }),
    ];
    for (const attempt of attempts) {
      expect((await attempt).error?.message).toMatch(/locked/);
    }
  });
});

describe("survey", () => {
  it("shows questions only while the survey is open", async () => {
    const open = await makeProduct();
    const closed = await makeProduct({ open: false });
    const a = await anon.rpc("get_survey", { p_slug: open.slug });
    const b = await anon.rpc("get_survey", { p_slug: closed.slug });
    expect(a.data.questions).toHaveLength(5);
    expect(b.data).toMatchObject({ name: closed.slug, survey_open: false, questions: [] });
    expect((await anon.from("questions").select("id").eq("product_id", closed.id)).data).toEqual([]);
  });

  it("returns nothing for an unknown link", async () => {
    expect((await anon.rpc("get_survey", { p_slug: "no-such-product" })).data).toBeNull();
  });

  it("rejects answers to a closed survey", async () => {
    const p = await makeProduct({ open: false });
    const res = await submit(anon, p.slug, { [p.q.choice]: "Yes" });
    expect(res.error?.message).toMatch(/closed/);
    expect(await count("responses", "product_id", p.id)).toBe(0);
  });

  it("stores every answer type, anonymously when the name is blank", async () => {
    const p = await makeProduct();
    const answers = {
      [p.q.choice]: "No",
      [p.q.checkbox]: ["Red", "Blue"],
      [p.q.scale]: 4,
      [p.q.text]: "Nice",
      [p.q.number]: 25000,
    };
    expect((await submit(anon, p.slug, answers, "   ")).error).toBeNull();
    const res = await admin.from("responses").select("name, answers(question_id, value)").eq("product_id", p.id).single();
    expect(res.data?.name).toBeNull();
    expect(Object.fromEntries(res.data!.answers.map((a) => [a.question_id, a.value]))).toEqual(answers);
  });

  it.each([
    ["a missing required answer", {}],
    ["a choice that is not an option", { choice: "Perhaps" }],
    ["a checkbox value that is not an option", { choice: "Yes", checkbox: ["Green"] }],
    ["a repeated checkbox value", { choice: "Yes", checkbox: ["Red", "Red"] }],
    ["a scale outside 1-5", { choice: "Yes", scale: 6 }],
    ["a fractional scale", { choice: "Yes", scale: 2.5 }],
    ["text where a number belongs", { choice: "Yes", number: "cheap" }],
    ["an over-long text", { choice: "Yes", text: "x".repeat(2001) }],
    ["a short text padded past the limit", { choice: "Yes", text: "x" + " ".repeat(3000) }],
    ["a text of only newlines and tabs", { choice: "Yes", text: "\n\t\n" }],
    ["an unknown question", { choice: "Yes", [randomUUID()]: "x" }],
  ])("rejects %s and saves nothing", async (_label, answers) => {
    const p = await makeProduct();
    const byId = Object.fromEntries(
      Object.entries(answers).map(([k, v]) => [p.q[k as keyof typeof p.q] ?? k, v]),
    );
    expect((await submit(anon, p.slug, byId)).error).not.toBeNull();
    expect(await count("responses", "product_id", p.id)).toBe(0);
  });
});

describe("collage switch", () => {
  const setPublic = (value: boolean) => service.from("app_settings").update({ collage_public: value }).eq("id", true);

  it("lets anonymous visitors list products while public", async () => {
    const res = await anon.from("products").select("id").eq("id", answered.id);
    expect(res.data).toHaveLength(1);
  });

  it("hides the list from non-admins when admin-only, while survey links keep working", async () => {
    await setPublic(false);
    try {
      expect((await anon.from("products").select("id")).data).toEqual([]);
      expect((await outsider.from("products").select("id")).data).toEqual([]);
      expect((await anon.from("product_images").select("id")).data).toEqual([]);
      expect((await admin.from("products").select("id").eq("id", answered.id)).data).toHaveLength(1);
      expect((await anon.rpc("get_survey", { p_slug: answered.slug })).data.name).toBe(answered.slug);
    } finally {
      await setPublic(true);
    }
  });
});
