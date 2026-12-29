import { describe, expect, it } from "vitest";
import { imdbUrl, pickTrailer, type RawVideo } from "../videos";

const video = (over: Partial<RawVideo>): RawVideo => ({
  key: "k",
  site: "YouTube",
  type: "Trailer",
  official: true,
  iso_639_1: "en",
  published_at: "2024-01-01T00:00:00Z",
  ...over,
});

describe("pickTrailer", () => {
  it("prefers a Turkish trailer, then English", () => {
    expect(pickTrailer([video({ key: "en" }), video({ key: "tr", iso_639_1: "tr" }), video({ key: "ja", iso_639_1: "ja" })])).toBe("tr");
    expect(pickTrailer([video({ key: "ja", iso_639_1: "ja" }), video({ key: "en" })])).toBe("en");
  });

  it("prefers a trailer to a teaser, official to fan-made, newest last", () => {
    expect(pickTrailer([video({ key: "teaser", type: "Teaser", iso_639_1: "tr" }), video({ key: "trailer" })])).toBe("trailer");
    expect(pickTrailer([video({ key: "fan", official: false }), video({ key: "official" })])).toBe("official");
    expect(pickTrailer([video({ key: "old" }), video({ key: "new", published_at: "2025-05-01T00:00:00Z" })])).toBe("new");
  });

  it("ignores clips, featurettes and other sites, and may find nothing", () => {
    expect(pickTrailer([video({ type: "Clip" }), video({ site: "Vimeo" }), video({ type: "Featurette" })])).toBeNull();
    expect(pickTrailer([])).toBeNull();
  });
});

describe("imdbUrl", () => {
  it("links to the title page", () => {
    expect(imdbUrl("tt27503384")).toBe("https://www.imdb.com/title/tt27503384/");
  });
});
