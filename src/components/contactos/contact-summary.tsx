import { Skeleton } from '@/components/ui/skeleton';
import { formatNumber } from '@/lib/format';
import type { Resumen } from '@/types/contacts/contacts.type';

const ITEMS = [
  { key: 'total', label: 'Participantes' },
  { key: 'activos', label: 'Activos' },
  { key: 'desactivados', label: 'Desactivados' },
  { key: 'desactivadosPorPremio', label: 'Desactivados por ganar' },
] as const;

/** Resumen de toda la lista (no depende de la búsqueda ni del filtro). */
export function ContactSummary({ resumen }: { resumen: Resumen | undefined }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Resumen de participantes">
      {ITEMS.map(({ key, label }) => (
        <div key={key} className="rounded-lg border bg-card p-4">
          <dd className="text-2xl leading-none font-black text-brand md:text-3xl">
            {resumen ? formatNumber(resumen[key]) : <Skeleton className="h-7 w-14" />}
          </dd>
          <dt className="mt-1.5 text-sm text-muted-foreground">{label}</dt>
        </div>
      ))}
    </dl>
  );
}
