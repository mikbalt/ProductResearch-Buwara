import Link from "next/link";
import { logout } from "@/app/login/actions";
import { requireAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <main>
      <nav className="bar">
        <span className="row">
          <Link href="/admin">All products</Link>
          <Link href="/">Collage</Link>
        </span>
        <form action={logout}>
          <button className="secondary">Log out</button>
        </form>
      </nav>
      {children}
    </main>
  );
}
