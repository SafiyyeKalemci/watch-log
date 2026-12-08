import { describe, expect, it } from "vitest";
import { ratingLabel, starFill } from "../rating";

describe("starFill", () => {
  it("fills whole and half stars for a 1-10 rating", () => {
    // 7 = three and a half stars
    expect([1, 2, 3, 4, 5].map((i) => starFill(7, i))).toEqual([1, 1, 1, 0.5, 0]);
    expect([1, 2, 3, 4, 5].map((i) => starFill(10, i))).toEqual([1, 1, 1, 1, 1]);
    expect([1, 2, 3, 4, 5].map((i) => starFill(1, i))).toEqual([0.5, 0, 0, 0, 0]);
  });
});

describe("ratingLabel", () => {
  it("uses a Turkish decimal comma", () => {
    expect(ratingLabel(7)).toBe("3,5");
    expect(ratingLabel(8)).toBe("4");
  });
});
