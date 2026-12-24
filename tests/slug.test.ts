import { describe, expect, it } from "vitest";
import { slugify } from "../src/lib/slug";

describe("slugify", () => {
  it("turns a product name into a readable link", () => {
    expect(slugify("  Kopi Susu: 250 ml! ")).toBe("kopi-susu-250-ml");
  });

  it("strips accents instead of dropping the letter", () => {
    expect(slugify("Crème Brûlée")).toBe("creme-brulee");
  });

  it("falls back when nothing usable is left", () => {
    expect(slugify("☕☕")).toBe("product");
  });

  it("stays within the database limit without a trailing dash", () => {
    const slug = slugify(`${"a".repeat(69)} bcd`);
    expect(slug.length).toBeLessThanOrEqual(70);
    expect(slug.endsWith("-")).toBe(false);
  });
});
