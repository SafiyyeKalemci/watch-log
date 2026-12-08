/** A placeholder page in the notebook style, for sections built later */
export function ComingSoon({
  kicker,
  title,
  description,
  items,
  tape = "#F5C6D1",
}: {
  kicker: string;
  title: string;
  description: string;
  items: string[];
  tape?: string;
}) {
  return (
    <section className="paper-dots relative rounded-2xl border border-line px-6 py-10 sm:px-10">
      <span aria-hidden className="washi -top-2.5 left-10 w-28 -rotate-3" style={{ background: tape }} />
      <p className="font-hand text-2xl text-ink-soft">{kicker}</p>
      <h1 className="mt-1 font-serif text-4xl tracking-tight">{title}</h1>
      <p className="mt-3 max-w-xl text-lg leading-relaxed">{description}</p>
      <ul className="mt-6 flex flex-col gap-2">
        {items.map((item) => (
          <li key={item} className="flex items-baseline gap-3">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 translate-y-[-1px] rounded-full border-2 border-ink-soft" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mt-8 inline-block rounded-full border border-dashed border-ink-soft/50 px-4 py-1.5 text-sm font-bold text-ink-soft">
        bu sayfa yakında dolacak
      </p>
    </section>
  );
}
