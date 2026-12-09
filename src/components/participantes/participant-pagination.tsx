import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import type { Paginacion } from '@/types/participants/event-participants.type';

/** "Página 2 de 14 · 683 participantes" con anterior / siguiente. */
export function ParticipantPagination({
  paginacion,
  onPageChange,
  disabled,
}: {
  paginacion: Paginacion;
  onPageChange: (page: number) => void;
  disabled: boolean;
}) {
  const { pagina, totalPaginas, total } = paginacion;
  const pages = Math.max(totalPaginas, 1);

  return (
    <nav
      aria-label="Paginación"
      className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between"
    >
      <p className="text-sm text-muted-foreground">
        Página {formatNumber(pagina)} de {formatNumber(pages)} · {formatNumber(total)}{' '}
        {total === 1 ? 'participante' : 'participantes'}
      </p>
      <div className="flex w-full gap-2 sm:w-auto">
        <Button
          variant="outline"
          className="flex-1 sm:flex-none"
          disabled={disabled || pagina <= 1}
          onClick={() => onPageChange(pagina - 1)}
        >
          <ChevronLeft /> Anterior
        </Button>
        <Button
          variant="outline"
          className="flex-1 sm:flex-none"
          disabled={disabled || pagina >= pages}
          onClick={() => onPageChange(pagina + 1)}
        >
          Siguiente <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
