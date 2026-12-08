export const SHOW_STATUSES = [
  { key: "watching", label: "izliyorum" },
  { key: "completed", label: "bitti" },
  { key: "on_hold", label: "ara verdim" },
  { key: "dropped", label: "bıraktım" },
] as const;

export type ShowStatus = (typeof SHOW_STATUSES)[number]["key"];

export function statusLabel(key: string): string {
  return SHOW_STATUSES.find((s) => s.key === key)?.label ?? key;
}
