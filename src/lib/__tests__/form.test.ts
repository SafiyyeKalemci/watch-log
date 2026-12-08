import { describe, expect, it } from "vitest";
import * as field from "../form";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

describe("text", () => {
  it("trims and cuts to the maximum length", () => {
    expect(field.text(form({ note: "  merhaba  " }), "note", 280)).toBe("merhaba");
    expect(field.text(form({ note: "abcdef" }), "note", 3)).toBe("abc");
  });

  it("turns empty or missing values into null", () => {
    expect(field.text(form({ note: "   " }), "note", 280)).toBeNull();
    expect(field.text(form({}), "note", 280)).toBeNull();
  });
});

describe("int", () => {
  it("reads whole numbers only", () => {
    expect(field.int(form({ n: "7" }), "n")).toBe(7);
    expect(field.int(form({ n: "7.5" }), "n")).toBeNull();
    expect(field.int(form({ n: "abc" }), "n")).toBeNull();
    expect(field.int(form({}), "n")).toBeNull();
  });
});

describe("date", () => {
  it("accepts YYYY-MM-DD, null for empty, false for anything else", () => {
    expect(field.date(form({ d: "2026-12-08" }), "d")).toBe("2026-12-08");
    expect(field.date(form({ d: "" }), "d")).toBeNull();
    expect(field.date(form({ d: "08.12.2026" }), "d")).toBe(false);
  });
});

describe("mood", () => {
  it("accepts known moods only", () => {
    expect(field.mood(form({ m: "uncanny" }), "m")).toBe("uncanny");
    expect(field.mood(form({ m: "" }), "m")).toBeNull();
    expect(field.mood(form({ m: "angry" }), "m")).toBe(false);
  });
});

describe("rating", () => {
  it("keeps 1-10 and treats everything else as no rating", () => {
    expect(field.rating(form({ r: "7" }), "r")).toBe(7);
    expect(field.rating(form({ r: "0" }), "r")).toBeNull();
    expect(field.rating(form({ r: "11" }), "r")).toBeNull();
    expect(field.rating(form({ r: "" }), "r")).toBeNull();
  });
});

describe("checkbox", () => {
  it("is true only when checked", () => {
    expect(field.checkbox(form({ c: "on" }), "c")).toBe(true);
    expect(field.checkbox(form({}), "c")).toBe(false);
  });
});
