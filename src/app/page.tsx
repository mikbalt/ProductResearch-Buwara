import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { imageUrl } from "@/lib/supabase/env";
import { serverSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// The collage. It reads product names, descriptions and images only, never results.
export default async function CollagePage() {
  const supabase = await serverSupabase();
  const [{ data: isAdmin }, { data: isPublic }] = await Promise.all([
    supabase.rpc("is_admin"),
    supabase.rpc("collage_is_public"),
  ]);
  if (!isPublic && !isAdmin) redirect("/login");

  const { data: products, error } = await supabase
    .from("products")
    .select("id, slug, name, description, product_images(path, position)")
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "product_images" });
  if (error) throw new Error(error.message);

  return (
    <main>
      <header className="bar">
        <h1>Products</h1>
        <Link href="/admin">{isAdmin ? "Admin" : "Admin login"}</Link>
      </header>
      {products.length === 0 && <p>No products yet.</p>}
      <ul className="collage">
        {products.map((product) => (
          <li key={product.id} className="card">
            <Link href={`/s/${product.slug}`}>
              <div className="mosaic">
                {product.product_images.map((image, index) => (
                  <Image
                    key={image.path}
                    src={imageUrl(image.path)}
                    alt={`${product.name}, image ${index + 1}`}
                    width={600}
                    height={600}
                    unoptimized
                  />
                ))}
              </div>
              <h2>{product.name}</h2>
            </Link>
            <p className="prewrap">{product.description}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
