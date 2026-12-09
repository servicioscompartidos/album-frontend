import { Check } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ParticipanteEvento } from '@/types/participants/event-participants.type';

interface AttendanceCellProps {
  participante: ParticipanteEvento;
  onMark: (participante: ParticipanteEvento, presente: boolean) => void;
  /** En el celular el botón "Marcar presente" ocupa todo el ancho. */
  block?: boolean;
}

/**
 * La acción principal al pasar lista. Invitado: "Marcar presente" (44 px). Presente: la marca con la
 * hora (y "por QR" si vino así) y un "Deshacer" chico.
 */
export function AttendanceCell({ participante, onMark, block = false }: AttendanceCellProps) {
  const { name } = participante.persona;

  if (participante.asistencia === 'invitado') {
    return (
      <Button
        variant="outline"
        className={cn('h-11', block && 'w-full')}
        aria-label={`Marcar presente a ${name}`}
        onClick={() => onMark(participante, true)}
      >
        Marcar presente
      </Button>
    );
  }

  const time = participante.presenteEn ? formatTime(participante.presenteEn) : '';
  return (
    <div className={cn('flex items-center gap-2', block && 'w-full justify-between')}>
      <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-success-muted px-3 text-sm font-bold text-success">
        <Check className="size-4" aria-hidden />
        <span>
          Presente{time && ` · ${time}`}
          {participante.presentePor === 'qr' && ' · por QR'}
        </span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="h-11 md:h-9"
        aria-label={`Deshacer presente de ${name}`}
        onClick={() => onMark(participante, false)}
      >
        Deshacer
      </Button>
    </div>
  );
}
