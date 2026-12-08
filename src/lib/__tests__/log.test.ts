import { describe, expect, it } from "vitest";
import { describeError } from "../log";

describe("describeError", () => {
  it("spells out a Supabase/PostgREST error", () => {
    expect(
      describeError({
        code: "PGRST205",
        message: "Could not find the table 'public.suggestions' in the schema cache",
        details: null,
        hint: "Perhaps you meant the table 'public.shows'",
      }),
    ).toBe(
      "PGRST205: Could not find the table 'public.suggestions' in the schema cache (Perhaps you meant the table 'public.shows')",
    );
  });

  it("handles plain errors and strings", () => {
    expect(describeError(new Error("TMDB responded 401"))).toBe("TMDB responded 401");
    expect(describeError("oops")).toBe("oops");
  });

  it("falls back to JSON for other objects", () => {
    expect(describeError({ status: 502 })).toBe('{"status":502}');
  });
});
