// Create (or re-password) the shared admin account. Safe to run again.
//
//   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='long password' npm run admin:create
//
// Targets the local stack by default. For a cloud project also set SUPABASE_URL
// and SUPABASE_SERVICE_ROLE_KEY in the shell. Never put that key in an env file
// the app reads.
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
if (!email || !password) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD.");
  process.exit(1);
}

function local(name) {
  const out = execFileSync("npx", ["supabase", "status", "-o", "env"], { encoding: "utf8" });
  return out.match(new RegExp(`^${name}="?([^"\\n]*)`, "m"))?.[1];
}

const url = process.env.SUPABASE_URL ?? local("API_URL");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? local("SERVICE_ROLE_KEY");
const supabase = createClient(url, key, { auth: { persistSession: false } });

const fail = (error) => {
  if (error) throw new Error(error.message);
};

const list = await supabase.auth.admin.listUsers();
fail(list.error);
let user = list.data.users.find((u) => u.email === email.toLowerCase());
if (user) {
  fail((await supabase.auth.admin.updateUserById(user.id, { password })).error);
} else {
  const created = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  fail(created.error);
  user = created.data.user;
}
fail((await supabase.from("admins").upsert({ user_id: user.id })).error);
console.log(`${email} is an admin on ${url}`);
