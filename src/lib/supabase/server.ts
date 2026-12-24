import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseEnv } from "./env";

/** Acts as whoever is signed in (or anonymous). Row level security does the rest. */
export async function serverSupabase() {
  const cookieStore = await cookies();
  const { url, anonKey } = supabaseEnv();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (all) => {
        try {
          all.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot set cookies; src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** For admin pages and actions. The database enforces the same rule on its own. */
export async function requireAdmin() {
  const supabase = await serverSupabase();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/login");
  return supabase;
}
