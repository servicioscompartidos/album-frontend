import { http, HttpResponse } from 'msw';

import {
  eventNotFoundBody,
  slugOfEvent,
  unauthorizedBody,
} from '@/mocks/handlers/moderation.handlers';
import {
  adminSessionOpen,
  checkAccess,
  lastChangeOf,
  ok,
  visibleFotos,
} from '@/mocks/handlers/photos.handlers';
import { headers, PAST_EVENT_SLUG, TODAY_EVENT_SLUG } from '@/mocks/handlers/participants.handlers';
import { compareAscending } from '@/features/presentation/presentation-queue';

/**
 * Handlers de la presentación (fase 4 de la feature 3), a partir de
 * `docs/prompts/feature-3-fase-4-presentacion.md` del backend: las mismas fotos visibles, de la
 * más vieja a la más nueva, con `total`, `ultimoCambio` y `recortada`. En vivo se usan los
 * canales del álbum y de la moderación (ya mockeados).
 */

const EVENTS: Record<string, { name: string; eventDate: string }> = {
  [TODAY_EVENT_SLUG]: { name: 'Fiesta de fin de año', eventDate: '2026-12-20' },
  [PAST_EVENT_SLUG]: { name: 'Día de la familia', eventDate: '2026-11-01' },
};

function presentationOf(slug: string, recortada = false) {
  const fotos = visibleFotos(slug).sort(compareAscending);
  const evento = EVENTS[slug] ?? { name: slug, eventDate: '2026-12-20' };
  return {
    evento: { slug, ...evento },
    fotos,
    total: fotos.length,
    ultimoCambio: lastChangeOf(slug),
    recortada,
  };
}

export const albumPresentationHandler = http.get(
  '/api/album/:slug/presentacion',
  ({ request, params }) => {
    const slug = String(params.slug);
    const access = checkAccess(request, slug);
    if (access.error) return access.error;
    return ok(200, 'Presentación', 'Fotos visibles del evento.', presentationOf(slug));
  },
);

export const adminPresentationHandler = http.get(
  '/api/eventos/:eventoId/presentacion',
  ({ params }) => {
    if (!adminSessionOpen) return HttpResponse.json(unauthorizedBody, { status: 401, headers });
    const slug = slugOfEvent(String(params.eventoId));
    if (!slug) return HttpResponse.json(eventNotFoundBody, { status: 404, headers });
    return ok(200, 'Presentación', 'Fotos visibles del evento.', presentationOf(slug));
  },
);

export const presentationHandlers = [albumPresentationHandler, adminPresentationHandler];
