import { describe, expect, it } from "vitest";
import { countAnswers, numberSummary } from "../src/lib/stats";

describe("numberSummary", () => {
  it("returns null when nobody answered", () => {
    expect(numberSummary([])).toBeNull();
  });

  it("takes the middle value of an odd count, regardless of input order", () => {
    expect(numberSummary([30, 10, 20])).toEqual({ count: 3, min: 10, median: 20, max: 30 });
  });

  it("averages the two middle values of an even count", () => {
    expect(numberSummary([40, 10, 30, 20])).toEqual({ count: 4, min: 10, median: 25, max: 40 });
  });

  it("sorts numerically, not alphabetically", () => {
    expect(numberSummary([100000, 9000, 25000])?.median).toBe(25000);
  });

  it("does not reorder the caller's array", () => {
    const values = [3, 1, 2];
    numberSummary(values);
    expect(values).toEqual([3, 1, 2]);
  });
});

describe("countAnswers", () => {
  it("counts multiple choice answers in option order, including unpicked options", () => {
    expect(countAnswers({ type: "choice", options: ["Yes", "No", "Maybe"] }, ["No", "Yes", "No"])).toEqual([
      { label: "Yes", count: 1 },
      { label: "No", count: 2 },
      { label: "Maybe", count: 0 },
    ]);
  });

  it("counts every ticked box of a checkbox answer", () => {
    expect(countAnswers({ type: "checkbox", options: ["Red", "Blue"] }, [["Red", "Blue"], ["Blue"]])).toEqual([
      { label: "Red", count: 1 },
      { label: "Blue", count: 2 },
    ]);
  });

  it("always shows all five points of a 1-5 scale", () => {
    expect(countAnswers({ type: "scale", options: [] }, [5, 5, 1]).map((b) => b.count)).toEqual([1, 0, 0, 0, 2]);
  });
});
