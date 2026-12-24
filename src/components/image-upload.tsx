"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";
import { browserSupabase } from "@/lib/supabase/client";

// The file goes from the browser straight to Supabase Storage: server actions and
// Vercel both cap request bodies below the size of a phone photo.
export function ImageUpload({
  productId,
  remaining,
  nextPosition,
}: {
  productId: string;
  remaining: number;
  nextPosition: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = [...(input.files ?? [])];
    setError(files.length > remaining ? `Only ${remaining} more can be added; the rest were skipped.` : "");
    setBusy(true);
    const supabase = browserSupabase();
    const bucket = supabase.storage.from("product-images");

    for (const [index, file] of files.slice(0, remaining).entries()) {
      const path = `${productId}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
      const uploaded = await bucket.upload(path, file, { contentType: file.type });
      if (uploaded.error) {
        setError(`${file.name}: ${uploaded.error.message}`);
        break;
      }
      const saved = await supabase
        .from("product_images")
        .insert({ product_id: productId, path, position: nextPosition + index });
      if (saved.error) {
        await bucket.remove([path]);
        setError(saved.error.message);
        break;
      }
    }

    input.value = "";
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="stack">
      <label className="stack">
        Add images (JPEG, PNG, WebP or GIF, up to 5 MB each)
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={upload} disabled={busy} />
      </label>
      {busy && <p role="status">Uploading…</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
