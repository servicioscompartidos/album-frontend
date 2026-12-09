import type { Evento } from '@/types/events/events.type';

const MONTHS = [
  'ENE',
  'FEB',
  'MAR',
  'ABR',
  'MAY',
  'JUN',
  'JUL',
  'AGO',
  'SEP',
  'OCT',
  'NOV',
  'DIC',
] as const;

/** Hoy como `YYYY-MM-DD` en la fecha local (la fecha del evento no tiene hora ni zona). */
export function todayIso(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** `true` si la fecha (`YYYY-MM-DD`) es anterior a hoy. Una fecha mal escrita no cuenta como pasada. */
export function isPastDate(eventDate: string, today: string = todayIso()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(eventDate) && eventDate < today;
}

/**
 * Divide los eventos en próximos (hoy o después, del más cercano al más lejano) y anteriores (del
 * más reciente al más viejo). Compara solo fechas, sin horas.
 */
export function splitEvents(
  eventos: Evento[],
  today: string = todayIso(),
): { proximos: Evento[]; anteriores: Evento[] } {
  const proximos = eventos
    .filter((evento) => !isPastDate(evento.eventDate, today))
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  const anteriores = eventos
    .filter((evento) => isPastDate(evento.eventDate, today))
    .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  return { proximos, anteriores };
}

export interface DateBlockParts {
  day: string;
  month: string;
  /** Solo si el año no es el actual. */
  year: string | null;
}

/** Partes del bloque de fecha de la tarjeta: día, mes abreviado y año (si no es el actual). */
export function dateBlockParts(eventDate: string, today: string = todayIso()): DateBlockParts {
  const [year = '', month = '1', day = '1'] = eventDate.split('-');
  return {
    day: String(Number(day)),
    month: MONTHS[Number(month) - 1] ?? '',
    year: year === today.slice(0, 4) ? null : year,
  };
}

/**
 * Evento que se abre por defecto en la lista de participantes: el próximo más cercano o, si no hay
 * próximos, el anterior más reciente. `undefined` si no hay eventos.
 */
export function pickDefaultEvent(
  eventos: Evento[],
  today: string = todayIso(),
): Evento | undefined {
  const { proximos, anteriores } = splitEvents(eventos, today);
  return proximos[0] ?? anteriores[0];
}
