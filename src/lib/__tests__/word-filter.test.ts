import { describe, expect, it } from "vitest";
import { hasLink, hasRudeWord } from "../word-filter";

describe("hasRudeWord", () => {
  it("catches rude words in Turkish and English, any case", () => {
    expect(hasRudeWord("Siktir git")).toBe(true);
    expect(hasRudeWord("bu ne biçim OROSPU çocuğu")).toBe(true);
    expect(hasRudeWord("what the fuck")).toBe(true);
    expect(hasRudeWord("seni gidi piç")).toBe(true);
  });

  it("sees through letter swaps, stretched letters and Turkish letters", () => {
    expect(hasRudeWord("s1kt1r")).toBe(true);
    expect(hasRudeWord("siiiiktir")).toBe(true);
    expect(hasRudeWord("sıktır")).toBe(true);
    expect(hasRudeWord("f*ck")).toBe(false); // a starred word is already censored
    expect(hasRudeWord("sh1t")).toBe(true);
  });

  it("leaves innocent words alone", () => {
    for (const text of [
      "Perfect Days'i izlemelisin, çok sakin bir film",
      "Sikke koleksiyoncusu bir adamın hikâyesi",
      "ama bence çok güzeldi",
      "I got it, amazing picture",
      "Pustular olmayan bir sahne",
      "Siklon sahnesi muhteşemdi",
      "Dick Tracy",
      "Amina adında bir karakter var",
    ]) {
      expect([text, hasRudeWord(text)]).toEqual([text, false]);
    }
  });
});

describe("hasLink", () => {
  it("finds web addresses", () => {
    expect(hasLink("http://spam.example")).toBe(true);
    expect(hasLink("bak: www.site.net")).toBe(true);
    expect(hasLink("netflix.com'da var")).toBe(true);
  });

  it("doesn't mistake titles and sentences for links", () => {
    expect(hasLink("Mr. Robot'u izle")).toBe(false);
    expect(hasLink("Dr. Stone. Çok güzel.")).toBe(false);
    expect(hasLink("3.5 puan verirdim")).toBe(false);
  });
});
