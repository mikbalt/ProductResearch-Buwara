import { execFileSync } from "node:child_process";

/** Keys and URL of the running local Supabase stack. Tests never touch a cloud project. */
export function localSupabase() {
  const out = execFileSync("npx", ["supabase", "status", "-o", "env"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const vars = Object.fromEntries(
    [...out.matchAll(/^([A-Z0-9_]+)="?([^"\n]*)"?$/gm)].map((m) => [m[1], m[2]]),
  );
  const { API_URL: url, ANON_KEY: anonKey, SERVICE_ROLE_KEY: serviceKey } = vars;
  if (!url || !anonKey || !serviceKey) {
    throw new Error("Local Supabase is not running. Run `npm run db:start` first.");
  }
  return { url, anonKey, serviceKey };
}
