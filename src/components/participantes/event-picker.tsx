import { ChevronDown } from 'lucide-react';

import { splitEvents, todayIso } from '@/lib/event-date';
import { formatShortDate } from '@/lib/format';
import type { Evento } from '@/types/events/events.type';

function optionLabel(evento: Evento): string {
  return `${evento.name} · ${formatShortDate(evento.eventDate)}`;
}

/**
 * Selector del evento cuya lista se ve: nombre y fecha, con los próximos primero (en el orden de
 * `splitEvents`) y los anteriores después. Es el `select` nativo: en el celular abre el selector del
 * sistema, al alcance del pulgar.
 */
export function EventPicker({
  eventos,
  value,
  onChange,
}: {
  eventos: Evento[];
  value: string;
  onChange: (eventoId: string) => void;
}) {
  const { proximos, anteriores } = splitEvents(eventos, todayIso());

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor="event-picker"
        className="text-xs font-bold tracking-widest text-muted-foreground uppercase"
      >
        Evento
      </label>
      <div className="relative md:max-w-md">
        <select
          id="event-picker"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full appearance-none rounded-md border border-input bg-background pr-10 pl-3 text-base font-medium outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
        >
          {proximos.length > 0 && (
            <optgroup label="Próximos">
              {proximos.map((evento) => (
                <option key={evento.id} value={evento.id}>
                  {optionLabel(evento)}
                </option>
              ))}
            </optgroup>
          )}
          {anteriores.length > 0 && (
            <optgroup label="Anteriores">
              {anteriores.map((evento) => (
                <option key={evento.id} value={evento.id}>
                  {optionLabel(evento)}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
      </div>
    </div>
  );
}
