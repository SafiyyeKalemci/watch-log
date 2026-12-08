import { describe, expect, it } from "vitest";
import { MIN_FILL_MS, parseSuggestion } from "../suggestion";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

const valid = { kind: "watch", message: "Perfect Days'i izlemelisin", elapsed_ms: String(MIN_FILL_MS + 5000) };

describe("parseSuggestion", () => {
  it("accepts a normal suggestion and trims it", () => {
    expect(parseSuggestion(form({ ...valid, name: "  Ayşe " }))).toEqual({
      status: "ok",
      suggestion: { kind: "watch", message: "Perfect Days'i izlemelisin", name: "Ayşe" },
    });
  });

  it("treats a filled honeypot as spam", () => {
    expect(parseSuggestion(form({ ...valid, website: "http://spam.example" })).status).toBe("spam");
  });

  it("treats forms sent too fast, or without JavaScript, as spam", () => {
    expect(parseSuggestion(form({ ...valid, elapsed_ms: "800" })).status).toBe("spam");
    const noTiming = form(valid);
    noTiming.delete("elapsed_ms");
    expect(parseSuggestion(noTiming).status).toBe("spam");
  });

  it("asks for a kind and a real message", () => {
    expect(parseSuggestion(form({ ...valid, kind: "other" }))).toMatchObject({ status: "invalid" });
    expect(parseSuggestion(form({ ...valid, message: " hi " }))).toMatchObject({ status: "invalid" });
    expect(parseSuggestion(form({ ...valid, message: "x".repeat(1001) }))).toMatchObject({ status: "invalid" });
  });

  it("keeps people anonymous unless they write a name", () => {
    const result = parseSuggestion(form({ ...valid, name: "   " }));
    expect(result.status === "ok" && result.suggestion.name).toBeNull();
  });

  it("cuts long names to fit the database", () => {
    const result = parseSuggestion(form({ ...valid, name: "a".repeat(100) }));
    expect(result.status === "ok" && result.suggestion.name?.length).toBe(60);
  });

  it("ignores fields the form doesn't have", () => {
    const result = parseSuggestion(form({ ...valid, contact: "someone@example.com", is_read: "true" }));
    expect(result.status === "ok" && result.suggestion).toEqual({
      kind: "watch",
      message: "Perfect Days'i izlemelisin",
      name: null,
    });
  });
});
