import { getMood } from "@/lib/moods";

/**
 * A viewing at home, drawn as a slip torn out of a lined notebook: ragged
 * top and bottom, a margin line in the mood's color. Cinema visits keep
 * their ticket; this is its quieter sibling.
 */
export function NotebookCard({ mood: key, children }: { mood: string | null; children: React.ReactNode }) {
  // Paper in a light tint of the mood (beige when there is none), lines and margin a few shades deeper
  const { bg, fg } = getMood(key) ?? { bg: "#E6DCCB", fg: "#8C8696" };
  const paper = `color-mix(in srgb, ${bg} 28%, #FFFDF8)`;
  const line = `color-mix(in srgb, ${bg} 60%, #FFFDF8)`;
  return (
    // The drop-shadows follow the torn outline, so the slip lifts off the page
    <div className="rotate-[0.4deg] [filter:drop-shadow(0_0_0.7px_rgba(62,58,79,0.45))_drop-shadow(0_2px_3px_rgba(62,58,79,0.08))]">
      <div
        className="torn-edges relative py-2.5 pl-5 pr-2"
        style={{
          // Longhand only: mixing "background" with "backgroundPosition" upsets React on re-render
          backgroundColor: paper,
          backgroundImage: `repeating-linear-gradient(${paper} 0 23px, ${line} 23px 24px)`,
          backgroundPosition: "0 6px",
        }}
      >
        {/* The margin line */}
        <span
          aria-hidden
          className="absolute inset-y-0 left-2.5 w-[2px]"
          style={{ background: `color-mix(in srgb, ${bg} 65%, ${fg})` }}
        />
        {children}
      </div>
    </div>
  );
}
