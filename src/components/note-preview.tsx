/**
 * A note as it shows in lists: up to two lines, then "devamını oku →" when
 * there is more (a long note, or a short note that gets cut). The whole
 * line already links to the title page, where everything is shown.
 */
export function NotePreview({ note, more, color }: { note: string | null; more: boolean; color: string }) {
  if (!note && !more) return null;
  return (
    <span className="block">
      {note && (
        <span className="line-clamp-2 font-hand text-xl leading-snug" style={{ color }}>
          {note}
        </span>
      )}
      {more && <span className="mt-0.5 block text-xs font-bold text-rose-ink">devamını oku →</span>}
    </span>
  );
}
