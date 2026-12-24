"use server";

import { redirect } from "next/navigation";
import { serverSupabase } from "@/lib/supabase/server";

export async function login(formData: FormData) {
  const supabase = await serverSupabase();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  const { data: isAdmin } = error ? { data: false } : await supabase.rpc("is_admin");
  if (!isAdmin) {
    if (!error) await supabase.auth.signOut();
    redirect("/login?error=1");
  }
  redirect("/admin");
}

export async function logout() {
  const supabase = await serverSupabase();
  await supabase.auth.signOut();
  redirect("/login");
}
