/** Shared page width and spacing under the site header */
export function PageShell({ children, narrow = false }: { children: React.ReactNode; narrow?: boolean }) {
  return (
    <main className={`mx-auto flex w-full flex-1 flex-col gap-8 px-5 pt-8 ${narrow ? "max-w-xl" : "max-w-5xl"}`}>
      {children}
    </main>
  );
}
