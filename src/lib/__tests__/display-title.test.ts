import { describe, expect, it } from "vitest";
import { pickDisplayTitle, pickLogo, pickPoster } from "../display-title";

const en = (title: string) => ({ iso_639_1: "en", data: { title } });

describe("pickDisplayTitle", () => {
  it("uses the English name for foreign titles", () => {
    expect(
      pickDisplayTitle({
        originalLanguage: "zh",
        originalTitle: "當男人戀愛時",
        localTitle: "Aşık Bir Erkek",
        translations: [en("Man in Love"), { iso_639_1: "tr", data: { title: "Aşık Bir Erkek" } }],
      }),
    ).toBe("Man in Love");
  });

  it("keeps the Turkish name for Turkish productions", () => {
    expect(
      pickDisplayTitle({
        originalLanguage: "tr",
        originalTitle: "Kış Uykusu",
        localTitle: "Kış Uykusu",
        translations: [en("Winter Sleep")],
      }),
    ).toBe("Kış Uykusu");
  });

  it("falls back to the original for English titles, then to the Turkish name", () => {
    // TMDB leaves the English translation empty when English is the original language
    expect(
      pickDisplayTitle({
        originalLanguage: "en",
        originalTitle: "The Rehearsal",
        localTitle: "Prova",
        translations: [{ iso_639_1: "en", data: { name: "" } }],
      }),
    ).toBe("The Rehearsal");
    expect(
      pickDisplayTitle({ originalLanguage: "ja", originalTitle: "フールナイト", localTitle: "Fool Night", translations: [] }),
    ).toBe("Fool Night");
  });

  it("reads series names too", () => {
    expect(
      pickDisplayTitle({
        originalLanguage: "ko",
        originalTitle: "오징어 게임",
        localTitle: "Kalamar Oyunu",
        translations: [{ iso_639_1: "en", data: { name: "Squid Game" } }],
      }),
    ).toBe("Squid Game");
  });
});

describe("pickLogo", () => {
  it("picks the best-voted English logo", () => {
    expect(
      pickLogo([
        { file_path: "/pt.png", aspect_ratio: 4, iso_639_1: "pt", vote_average: 9 },
        { file_path: "/a.png", aspect_ratio: 5.2, iso_639_1: "en", vote_average: 5.3 },
        { file_path: "/b.png", aspect_ratio: 5.1, iso_639_1: "en", vote_average: 5.6 },
      ]),
    ).toEqual({ path: "/b.png", aspectRatio: 5.1 });
  });

  it("returns null without an English logo", () => {
    expect(pickLogo([])).toBeNull();
    expect(pickLogo([{ file_path: "/ja.png", aspect_ratio: 3, iso_639_1: "ja" }])).toBeNull();
  });
});

describe("pickPoster", () => {
  const posters = [
    { file_path: "/en.jpg", iso_639_1: "en", vote_average: 6 },
    { file_path: "/zh-a.jpg", iso_639_1: "zh", vote_average: 5.1 },
    { file_path: "/zh-b.jpg", iso_639_1: "zh", vote_average: 5.4 },
  ];

  it("picks the best-voted poster in the original language", () => {
    expect(pickPoster(posters, "zh", "/default.jpg")).toBe("/zh-b.jpg");
  });

  it("falls back to TMDB's default poster", () => {
    expect(pickPoster(posters, "ja", "/default.jpg")).toBe("/default.jpg");
    expect(pickPoster([], undefined, null)).toBeNull();
  });
});
