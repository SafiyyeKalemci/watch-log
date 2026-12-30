import { describe, expect, it } from "vitest";
import { countPlaces, countryName, languageName } from "../places";

const entry = (title_id: number, original_language: string | null, countries: string[]) => ({
  title_id,
  titles: { title: `Yapım ${title_id}`, poster_path: null, original_language, countries },
});

describe("names", () => {
  it("names languages and countries in Turkish", () => {
    expect(languageName("ko")).toBe("Korece");
    expect(languageName("cn")).toBe("Kantonca"); // TMDB's code for Cantonese
    expect(languageName("xx")).toBeNull(); // TMDB: no language
    expect(countryName("KR")).toBe("Güney Kore");
    expect(countryName("US")).toBe("ABD");
    expect(countryName("HK")).toBe("Hong Kong");
  });
});

describe("countPlaces", () => {
  it("counts each title once, co-productions in every country", () => {
    const places = countPlaces([
      entry(1, "ko", ["KR"]),
      entry(1, "ko", ["KR"]), // a second season of the same series
      entry(2, "ko", ["KR"]),
      entry(3, "en", ["US", "GB"]),
      entry(4, "ja", ["JP"]),
      entry(5, null, []),
    ]);
    expect(places.languages).toEqual([
      { code: "ko", name: "Korece", count: 2 },
      { code: "en", name: "İngilizce", count: 1 },
      { code: "ja", name: "Japonca", count: 1 },
    ]);
    expect(places.countries.map((c) => `${c.name} ${c.count}`)).toEqual([
      "Güney Kore 2",
      "ABD 1",
      "Birleşik Krallık 1",
      "Japonya 1",
    ]);
    // Each country knows its titles, once each
    expect(places.countries[0].titles).toEqual([
      { id: 1, title: "Yapım 1", posterPath: null },
      { id: 2, title: "Yapım 2", posterPath: null },
    ]);
    expect(places.countries[1].titles.map((t) => t.id)).toEqual([3]);
  });
});
