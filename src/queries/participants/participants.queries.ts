import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { getMyEvent, list, listMyEvents, me } from '@/services/participants/participants.service';
import type { ParticipantesParams } from '@/types/participants/event-participants.type';

/** Query keys de los participantes (único lugar donde se definen). El token nunca va en la key. */
export const participantKeys = {
  all: ['participants'] as const,
  me: () => [...participantKeys.all, 'me'] as const,
  /** Los eventos de la persona del token (el token no va en la key: al cambiar de persona se borran). */
  myEvents: () => [...participantKeys.all, 'my-events'] as const,
  myEvent: (slug: string) => [...participantKeys.myEvents(), slug] as const,
  /** Todo lo de la lista de un evento (cada búsqueda, filtro y página). */
  event: (eventoId: string) => [...participantKeys.all, 'event', eventoId] as const,
  list: (eventoId: string, params: ParticipantesParams) =>
    [...participantKeys.event(eventoId), 'list', params] as const,
};

/**
 * ¿El registro guardado en el teléfono sigue valiendo? La usa la ruta `/` con `ensureQueryData`.
 * Un 401 significa que el token ya no vale: no se reintenta ni muestra toast.
 */
export function participantMeOptions() {
  return queryOptions({
    queryKey: participantKeys.me(),
    queryFn: ({ signal }) => me(signal),
    retry: false,
    meta: { showToast: false },
  });
}

/**
 * Lista de un evento con su resumen. `keepPreviousData`: al buscar o cambiar de página se sigue
 * viendo la lista anterior hasta que llega la nueva (solo dentro del mismo evento). Un 4xx/5xx lo
 * muestra la pantalla (no el toast).
 */
export function participantsListOptions(eventoId: string, params: ParticipantesParams) {
  return queryOptions({
    queryKey: participantKeys.list(eventoId, params),
    queryFn: ({ signal }) => list(eventoId, params, signal),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === eventoId ? keepPreviousData(previous) : undefined,
    meta: { showToast: false },
  });
}

/**
 * Los eventos en cuya lista está la persona (listado de `/`). Un error lo muestra la pantalla
 * (con "Reintentar"): sin toast. Un 401 lo atiende el `loader` de `/` (`validateParticipantRegistration`).
 */
export function myEventsOptions() {
  return queryOptions({
    queryKey: participantKeys.myEvents(),
    queryFn: ({ signal }) => listMyEvents(signal),
    retry: false,
    meta: { showToast: false },
  });
}

/**
 * Entrar a un evento por su slug (con la clave por slug). 401/403/404 los resuelve la ruta del
 * evento: sin reintentos y sin toast.
 */
export function myEventOptions(slug: string) {
  return queryOptions({
    queryKey: participantKeys.myEvent(slug),
    queryFn: ({ signal }) => getMyEvent(slug, signal),
    retry: false,
    meta: { showToast: false },
  });
}
