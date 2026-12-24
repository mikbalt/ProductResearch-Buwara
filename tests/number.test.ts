import { describe, expect, it } from "vitest";
import { parseNumber } from "../src/lib/number";

describe("parseNumber (id-ID: dot groups thousands, comma marks decimals)", () => {
  it.each([
    ["25.000", 25000],
    ["1.250.000", 1250000],
    ["25000", 25000],
    ["25,5", 25.5],
    ["25.000,50", 25000.5],
    [" 150.000 ", 150000],
    ["-1.500", -1500],
    ["0", 0],
  ])("reads %j as %d", (text, value) => {
    expect(parseNumber(text)).toBe(value);
  });

  // Refusing beats guessing: each of these would otherwise be saved as something else.
  it.each(["", "   ", "25.5", "2.50.000", "25.00", "1,2,3", "25,000.50", "25rb", "Rp 25.000", "1e5", "0x10"])(
    "refuses %j",
    (text) => {
      expect(parseNumber(text)).toBeNull();
    },
  );
});
