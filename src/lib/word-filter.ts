/**
 * A small filter for the public suggestion form: rude words and links.
 * Pure, so it is unit-tested. It is a courtesy, not a wall (a determined
 * person can always misspell a word), so it only matches whole words and a
 * few known stems, to keep innocent words like "sikke", "ama" or "got" out
 * of trouble.
 */

/** Letters people swap in to dodge filters */
const LEET: Record<string, string> = { "4": "a", "@": "a", "3": "e", "1": "i", "!": "i", "0": "o", "5": "s", $: "s", "7": "t" };

/** Turkish letters folded to plain ones, so "sıktır" and "siktir" match the same entry */
const FOLD: Record<string, string> = { ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c", â: "a", î: "i", û: "u" };

/** Whole words, folded (English and Turkish) */
const WORDS = new Set([
  // Turkish
  "sik", "sikim", "sikis", "amk", "aq", "amq", "oc", "yavsak", "pezevenk", "kahpe", "kaltak", "orospu", "ibne",
  "yarrak", "yarak", "gavat", "serefsiz", "amcik",
  // English
  "fuck", "fucks", "fucked", "fucking", "fucker", "motherfucker", "shit", "shitty", "bullshit", "bitch",
  "bitches", "cunt", "asshole", "bastard", "whore", "slut", "nigger", "nigga", "faggot", "retard", "dickhead",
]);

/** Words whose folded form is innocent ("got", "pic", "pust"…), so only matched as written */
const WORDS_AS_WRITTEN = new Set(["göt", "götü", "piç", "puşt"]);

/** Stems that only start rude words, so any word starting with them is caught */
const STEMS = [
  "orospu", "siktir", "sikerim", "sikeyim", "sikiyim", "sikik", "sikis", "yarrag", "yarrak", "pezevenk",
  "kahpe", "kaltak", "amcik", "aminako", "ibne", "serefsiz", "gavat",
  "fuck", "motherfuck", "bitch", "whore", "nigger", "faggot", "asshole",
];

function words(text: string): string[] {
  const lowered = text.toLocaleLowerCase("tr-TR");
  const unleeted = [...lowered].map((c) => LEET[c] ?? c).join("");
  return (
    unleeted
      .split(/[^\p{L}]+/u)
      .filter(Boolean)
      // "siiiktir" → "siktir"
      .map((w) => w.replace(/(\p{L})\1{2,}/gu, "$1"))
  );
}

const fold = (w: string) => [...w].map((c) => FOLD[c] ?? c).join("");

/** True when the text contains a rude word */
export function hasRudeWord(text: string): boolean {
  return words(text).some((w) => {
    if (WORDS_AS_WRITTEN.has(w)) return true;
    const folded = fold(w);
    // Repeated letters collapse to one too: "siik" is "sik"
    const squeezed = folded.replace(/(\p{L})\1+/gu, "$1");
    return [folded, squeezed].some((f) => WORDS.has(f) || STEMS.some((s) => f.startsWith(s)));
  });
}

const LINK = /https?:\/\/|www\.|\b[\p{L}0-9-]+\.(com|net|org|io|xyz|ru|tr|co|me|info|biz|site|online|link|app|dev|ly|gg|tv|cc)\b/iu;

/** True when the text holds a web address */
export function hasLink(text: string): boolean {
  return LINK.test(text);
}
