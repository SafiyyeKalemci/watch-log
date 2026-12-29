"use client";

import { useRouter } from "next/navigation";

/** A native dropdown whose options are links (the filters live in the URL) */
export function FilterSelect({
  label,
  value,
  options,
}: {
  label: string;
  value: string;
  options: { label: string; href: string; value: string }[];
}) {
  const router = useRouter();
  return (
    <label className="flex min-w-0 items-center">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => {
          const option = options.find((o) => o.value === e.target.value);
          if (option) router.push(option.href, { scroll: false });
        }}
        className="h-9 w-full min-w-0 cursor-pointer rounded-xl sm:w-auto border border-line bg-card pl-2.5 pr-1 text-[13px] font-semibold text-ink outline-none hover:border-ink-soft focus:border-ink-soft"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
