// Historial de la inscripción en la revisión admin (spec 009, E6).
import type { EntradaHistorial } from '@/lib/historial';

const formato = new Intl.DateTimeFormat('es-SV', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/El_Salvador',
});

export function HistorialInscripcion({ entradas }: { entradas: EntradaHistorial[] }) {
  return (
    <section aria-labelledby="historial-titulo" className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card">
      <h2 id="historial-titulo" className="m-0 text-[13px] font-extrabold tracking-wider text-muted uppercase">
        Historial
      </h2>
      {entradas.length === 0 ? (
        <p className="m-0 text-sm text-muted">Sin movimientos registrados.</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {entradas.map((e) => (
            <li key={e.id} className="flex flex-col gap-0.5 border-l-2 border-line pl-3">
              <span className="text-sm font-extrabold text-ink">{e.accion}</span>
              {e.detalle && <span className="text-[13px] break-words text-ink-soft">{e.detalle}</span>}
              <span className="text-xs text-muted">
                {/* timestamp sin zona en la base: se interpreta como UTC */}
                {formato.format(new Date(e.fecha.endsWith('Z') ? e.fecha : `${e.fecha}Z`))} · {e.autor}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
