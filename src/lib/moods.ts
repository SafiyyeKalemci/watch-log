/**
 * Mood colors: the values the "mood" column can hold, with each mood's
 * Turkish UI label, a short meaning and its colors: a soft but saturated
 * pastel for fills (bg) and a dark shade of the same hue for text on it (fg).
 *
 * Adding a mood: add it here AND update the CHECK constraint with a new
 * migration.
 */
export const MOODS = [
  { key: "melancholy", label: "hüzün", meaning: "sessiz bir keder, bitince uzaklara dalıyorsun", bg: "#9EC3EA", fg: "#2C4A6E" },
  { key: "warmth", label: "sıcaklık", meaning: "içini ısıtan bir yakınlık", bg: "#E8807F", fg: "#641420" },
  { key: "mystery", label: "gizem", meaning: "çözmek istediğin bir bilmece, ipuçlarını kafanda birleştiriyorsun", bg: "#BFA9E6", fg: "#4B3A75" },
  { key: "calm", label: "huzur", meaning: "endişelerden uzak bir dinginlik, içinde bir şey yerine oturuyor", bg: "#A9D8B6", fg: "#2F5A3E" },
  { key: "joy", label: "neşe", meaning: "içini hafifleten bir sevinç, gülümseyerek kapatıyorsun", bg: "#F7DA6A", fg: "#665008" },
  { key: "tension", label: "gerilim", meaning: "içini daraltan bir endişe, tetikte bekliyorsun", bg: "#F0AE8E", fg: "#7A3A1E" },
  { key: "uncanny", label: "tuhaflık", meaning: "rahatsız eden bir belirsizlik, ne olacağını kestiremiyorsun", bg: "#A5C2BD", fg: "#2F4F4C" },
  { key: "disappointment", label: "hayal kırıklığı", meaning: "beklentin yüksekti ama karşılamadı, bitince omuz silktin", bg: "#B8B6BE", fg: "#3D3B45" },
  { key: "boredom", label: "sıkıntı", meaning: "bir türlü geçmeyen dakikalar, saate baktın", bg: "#BDB892", fg: "#4A4728" },
  { key: "longing", label: "özlem", meaning: "kavuşamayan bir aşk, içinde buruk bir sızı", bg: "#C98A9A", fg: "#5A1F33" },
  { key: "hope", label: "umut", meaning: "her şey düzelebilir gibi, bitince içinde bir ışık", bg: "#8FD6D2", fg: "#145452" },
  { key: "nostalgia", label: "nostalji", meaning: "eski bir zamanı hatırlatan, tatlı bir geri dönüş", bg: "#C9A487", fg: "#56341E" },
] as const;

export type MoodKey = (typeof MOODS)[number]["key"];

export function getMood(key: string | null | undefined) {
  return MOODS.find((m) => m.key === key) ?? null;
}
