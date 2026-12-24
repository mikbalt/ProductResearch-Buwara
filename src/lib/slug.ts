/** Leaves room under the 80-character database limit for a uniqueness suffix. */
export function slugify(name: string) {
  const slug = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 70)
    .replace(/-+$/, "");
  return slug || "product";
}
