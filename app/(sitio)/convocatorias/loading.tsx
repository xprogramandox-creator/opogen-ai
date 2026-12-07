export default function CargandoConvocatorias() {
  return (
    <main
      id="contenido"
      className="min-h-app bg-transparent font-sans"
      aria-busy="true"
      aria-label="Cargando convocatorias"
    >
      <section className="mx-auto max-w-5xl px-5 py-12 sm:px-6 sm:py-16">
        <div className="max-w-2xl animate-pulse">
          <div className="h-3 w-28 rounded-full bg-[var(--txt3)]/25" />
          <div className="mt-4 h-10 w-4/5 rounded-xl bg-[var(--txt3)]/20" />
          <div className="mt-3 h-4 w-full rounded-lg bg-[var(--txt3)]/15" />
          <div className="mt-2 h-4 w-2/3 rounded-lg bg-[var(--txt3)]/15" />
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-[minmax(0,1fr)_280px]">
          <div className="h-11 animate-pulse rounded-xl border border-white/40 bg-[var(--card)]/70 backdrop-blur-md dark:border-white/10" />
          <div className="h-11 animate-pulse rounded-xl border border-white/40 bg-[var(--card)]/70 backdrop-blur-md dark:border-white/10" />
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, indice) => (
            <div
              key={indice}
              className="animate-pulse rounded-3xl border border-white/40 bg-white/50 p-5 shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-[#141b2d]/50 sm:p-6"
            >
              <div className="flex gap-2">
                <div className="h-6 w-16 rounded-full bg-[var(--txt3)]/20" />
                <div className="h-6 w-20 rounded-full bg-[var(--txt3)]/15" />
              </div>
              <div className="mt-4 h-5 w-11/12 rounded-lg bg-[var(--txt3)]/20" />
              <div className="mt-2 h-5 w-3/4 rounded-lg bg-[var(--txt3)]/15" />
              <div className="mt-4 h-3 w-2/5 rounded-lg bg-[var(--txt3)]/15" />
              <div className="mt-3 h-4 w-full rounded-lg bg-[var(--txt3)]/15" />
              <div className="mt-2 h-4 w-5/6 rounded-lg bg-[var(--txt3)]/15" />
              <div className="mt-5 grid grid-cols-3 gap-2">
                <div className="h-10 rounded-lg bg-[var(--txt3)]/10" />
                <div className="h-10 rounded-lg bg-[var(--txt3)]/10" />
                <div className="h-10 rounded-lg bg-[var(--txt3)]/10" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
