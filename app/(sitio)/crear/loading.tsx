export default function CargandoCrear() {
  return (
    <main className="min-h-app bg-transparent px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-2xl animate-pulse">
        <div className="mb-8 space-y-3 text-center">
          <div className="mx-auto h-8 w-56 rounded-lg bg-[var(--suave2)]" />
          <div className="mx-auto h-4 w-72 max-w-full rounded bg-[var(--suave2)]" />
        </div>
        <div className="rounded-3xl border border-white/40 bg-gradient-to-br from-sky-100/70 to-blue-300/50 p-6 shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-none dark:bg-[#141b2d]/50 sm:p-8">
          <div className="mx-auto mb-6 h-7 w-64 rounded bg-[var(--suave2)]" />
          <div className="mb-6 h-12 rounded-xl bg-white/60 dark:bg-[#141b2d]/60" />
          <div className="space-y-4">
            <div className="h-24 rounded-xl bg-white/60 dark:bg-[#141b2d]/60" />
            <div className="h-12 rounded-xl bg-white/60 dark:bg-[#141b2d]/60" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-12 rounded-xl bg-white/60 dark:bg-[#141b2d]/60" />
              <div className="h-12 rounded-xl bg-white/60 dark:bg-[#141b2d]/60" />
            </div>
          </div>
          <div className="mt-6 h-14 rounded-xl bg-[var(--azul)]/25" />
        </div>
      </div>
    </main>
  );
}
