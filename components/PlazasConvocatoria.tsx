import type { PlazaPorTurno } from "@/lib/convocatorias-db";

type Props = {
  plazas: string;
  plazasPorTurno?: PlazaPorTurno[];
  verBases: string;
};

export default function PlazasConvocatoria({
  plazas,
  plazasPorTurno,
  verBases,
}: Props) {
  if (!plazasPorTurno || plazasPorTurno.length === 0) {
    return <>{plazas || verBases}</>;
  }

  const total =
    plazas ||
    String(plazasPorTurno.reduce((suma, turno) => suma + turno.plazas, 0));

  return (
    <div className="w-full min-w-0 space-y-1 rounded-xl border border-white/40 bg-white/35 px-2.5 py-2 text-left dark:border-white/10 dark:bg-white/5">
      {plazasPorTurno.map((turno) => (
        <div
          key={turno.turno}
          className="flex items-baseline justify-between gap-3"
        >
          <span className="text-[var(--txt3)]">{turno.turno}:</span>
          <span className="font-bold text-[var(--txt)]">{turno.plazas}</span>
        </div>
      ))}
      <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-white/40 pt-1 dark:border-white/10">
        <span className="font-bold text-[var(--txt2)]">Total:</span>
        <span className="font-black text-[var(--txt)]">{total}</span>
      </div>
    </div>
  );
}
