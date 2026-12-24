// NEXT_PUBLIC_ values are inlined at build time, so they must be read by full name.
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (see .env.example).");
  }
  return { url, anonKey };
}

export const imageUrl = (path: string) =>
  `${supabaseEnv().url}/storage/v1/object/public/product-images/${path}`;
