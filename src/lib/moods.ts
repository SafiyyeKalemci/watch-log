/**
 * Mood colors: the values the "mood" column can hold, with each mood's
 * Turkish UI label, a short meaning and pastel colors.
 *
 * Adding a mood: add it here AND update the CHECK constraint with a new
 * migration.
 */
export const MOODS = [
  { key: "melancholy", label: "hüzün", meaning: "sessiz bir keder, bitince uzaklara dalıyorsun", bg: "#BFD7F0", fg: "#2C4A6E" },
  { key: "warmth", label: "sıcaklık", meaning: "içini ısıtan bir yakınlık", bg: "#F5C6D1", fg: "#7A3346" },
  { key: "mystery", label: "gizem", meaning: "çözmek istediğin bir bilmece, ipuçlarını kafanda birleştiriyorsun", bg: "#D6C8EE", fg: "#4B3A75" },
  { key: "calm", label: "huzur", meaning: "endişelerden uzak bir dinginlik, içinde bir şey yerine oturuyor", bg: "#CDE8D5", fg: "#2F5A3E" },
  { key: "joy", label: "neşe", meaning: "içini hafifleten bir sevinç, gülümseyerek kapatıyorsun", bg: "#FADFAE", fg: "#6E4C12" },
  { key: "tension", label: "gerilim", meaning: "içini daraltan bir endişe, tetikte bekliyorsun", bg: "#F6CDB8", fg: "#7A3A1E" },
  { key: "uncanny", label: "tuhaflık", meaning: "rahatsız eden bir belirsizlik, ne olacağını kestiremiyorsun", bg: "#C9D9D6", fg: "#2F4F4C" },
] as const;

export type MoodKey = (typeof MOODS)[number]["key"];

export function getMood(key: string | null | undefined) {
  return MOODS.find((m) => m.key === key) ?? null;
}
