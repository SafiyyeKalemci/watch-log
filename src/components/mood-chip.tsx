import { getMood } from "@/lib/moods";

export function MoodChip({ mood: key, className = "" }: { mood: string | null; className?: string }) {
  const mood = getMood(key);
  if (!mood) return null;
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${className}`}
      style={{ background: mood.bg, color: mood.fg }}
    >
      {mood.label}
    </span>
  );
}
