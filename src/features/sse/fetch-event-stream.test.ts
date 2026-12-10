import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
  BASE_RECONNECT_MS,
  fetchStreamEvent,
  IDLE_TIMEOUT_MS,
  MAX_RECONNECT_MS,
  openFetchEventStream,
  reconnectDelay,
  type StreamStatus,
} from '@/features/sse/fetch-event-stream';
import { useParticipantStore } from '@/store/participant.store';

interface Call {
  url: string;
  headers: Record<string, string>;
  signal: AbortSignal;
  /** Escribe en el cuerpo de esta conexión. */
  write: (text: string) => void;
  /** Cierra el cuerpo (fin del stream). */
  end: () => void;
}

/** `fetch` falso: cada llamada es una conexión que la prueba controla. */
function fakeFetch(responder?: (index: number) => Response | undefined) {
  const calls: Call[] = [];
  const impl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const index = calls.length;
    const custom = responder?.(index);
    const encoder = new TextEncoder();
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
    });
    const signal = init?.signal as AbortSignal;
    signal.addEventListener('abort', () => {
      try {
        controller.error(new DOMException('abort', 'AbortError'));
      } catch {
        // ya cerrado
      }
    });
    calls.push({
      url: String(input),
      headers: init?.headers as Record<string, string>,
      signal,
      write: (text) => controller.enqueue(encoder.encode(text)),
      end: () => controller.close(),
    });
    if (custom) return Promise.resolve(custom);
    return Promise.resolve(new Response(body, { status: 200 }));
  });
  return { calls, impl: impl as unknown as typeof fetch };
}

const flush = () => vi.advanceTimersByTimeAsync(0);

describe('reconnectDelay', () => {
  it('usa el retry del servidor (con tope) o 3 s creciente hasta 30 s', () => {
    expect(reconnectDelay(0, 1500)).toBe(1500);
    expect(reconnectDelay(5, 99_999)).toBe(MAX_RECONNECT_MS);
    expect(reconnectDelay(0, null)).toBe(BASE_RECONNECT_MS);
    expect(reconnectDelay(1, null)).toBe(6_000);
    expect(reconnectDelay(2, null)).toBe(12_000);
    expect(reconnectDelay(10, null)).toBe(MAX_RECONNECT_MS);
  });
});

describe('openFetchEventStream', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useParticipantStore.setState({ token: 'tok-123', participante: null });
  });
  afterEach(() => {
    vi.useRealTimers();
    useParticipantStore.setState({ token: null, participante: null });
  });

  const events = (onFoto: (n: number, id: string | null) => void) => ({
    foto: fetchStreamEvent(z.object({ n: z.number() }), (data, id) => onFoto(data.n, id)),
  });

  it('manda X-Device-Token y Last-Event-ID inicial, y entrega los eventos válidos', async () => {
    const { calls, impl } = fakeFetch();
    const received: Array<[number, string | null]> = [];
    const stream = openFetchEventStream({
      path: '/album/x/eventos',
      lastEventId: 41,
      events: events((n, id) => received.push([n, id])),
      fetchImpl: impl,
    });
    await flush();
    expect(calls[0]?.url).toMatch(/^https?:\/\/[^/]+\/api\/album\/x\/eventos$/);
    expect(calls[0]?.headers).toMatchObject({
      'X-Device-Token': 'tok-123',
      'Last-Event-ID': '41',
      Accept: 'text/event-stream',
    });
    expect(stream.getStatus()).toBe('en-vivo');

    calls[0]?.write('retry: 3000\n\nid: 42\nevent: foto\ndata: {"n":1}\n\n');
    calls[0]?.write(
      'id: 43\nevent: foto\ndata: {"n":"no"}\n\nid: 44\nevent: foto\ndata: no-json\n\n',
    );
    calls[0]?.write(': ping\n\nid: 45\nevent: otro\ndata: {}\n\n');
    await flush();
    expect(received).toEqual([[1, '42']]);
    // Los eventos inválidos o desconocidos igual avanzan el id: no se reenvían al reconectar.
    expect(stream.getLastEventId()).toBe('45');
    stream.close();
  });

  it('sin Last-Event-ID inicial no manda el header', async () => {
    const { calls, impl } = fakeFetch();
    const stream = openFetchEventStream({ path: '/x', events: {}, fetchImpl: impl });
    await flush();
    expect(calls[0]?.headers['Last-Event-ID']).toBeUndefined();
    stream.close();
  });

  it('si el stream termina espera el retry del servidor y reabre con el último id', async () => {
    const { calls, impl } = fakeFetch();
    const statuses: StreamStatus[] = [];
    const stream = openFetchEventStream({
      path: '/x',
      events: events(() => undefined),
      onStatusChange: (status) => statuses.push(status),
      fetchImpl: impl,
    });
    await flush();
    calls[0]?.write('retry: 2000\n\nid: 8\nevent: foto\ndata: {"n":1}\n\n');
    calls[0]?.end();
    await flush();
    expect(stream.getStatus()).toBe('reconectando');
    expect(calls).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1_999);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers['Last-Event-ID']).toBe('8');
    expect(statuses).toEqual(['en-vivo', 'reconectando', 'en-vivo']);
    stream.close();
  });

  it('ante errores de red espera 3 s, 6 s, 12 s… y se recupera', async () => {
    let attempts = 0;
    const calls: number[] = [];
    const failing = vi.fn(() => {
      attempts += 1;
      calls.push(Date.now());
      return Promise.reject(new TypeError('network'));
    }) as unknown as typeof fetch;
    const stream = openFetchEventStream({ path: '/x', events: {}, fetchImpl: failing });
    await flush();
    expect(attempts).toBe(1);
    expect(stream.getStatus()).toBe('reconectando');
    await vi.advanceTimersByTimeAsync(3_000);
    expect(attempts).toBe(2);
    await vi.advanceTimersByTimeAsync(5_999);
    expect(attempts).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempts).toBe(3);
    await vi.advanceTimersByTimeAsync(12_000);
    expect(attempts).toBe(4);
    stream.close();
  });

  it('una respuesta 5xx también se reintenta', async () => {
    const { calls, impl } = fakeFetch((index) =>
      index === 0 ? new Response('boom', { status: 503 }) : undefined,
    );
    const stream = openFetchEventStream({ path: '/x', events: {}, fetchImpl: impl });
    await flush();
    expect(stream.getStatus()).toBe('reconectando');
    await vi.advanceTimersByTimeAsync(3_000);
    expect(calls).toHaveLength(2);
    expect(stream.getStatus()).toBe('en-vivo');
    stream.close();
  });

  it('sin datos ni ping por más de 45 s, da la conexión por muerta y reabre', async () => {
    const { calls, impl } = fakeFetch();
    const stream = openFetchEventStream({
      path: '/x',
      events: {},
      lastEventId: 3,
      fetchImpl: impl,
    });
    await flush();
    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS - 1_000);
    calls[0]?.write(': ping\n\n');
    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS - 1_000);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.signal.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(calls[0]?.signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(BASE_RECONNECT_MS);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers['Last-Event-ID']).toBe('3');
    stream.close();
  });

  it('el evento online reintenta de inmediato, sin esperar', async () => {
    const { calls, impl } = fakeFetch();
    const stream = openFetchEventStream({ path: '/x', events: {}, fetchImpl: impl });
    await flush();
    calls[0]?.end();
    await flush();
    expect(calls).toHaveLength(1);
    window.dispatchEvent(new Event('online'));
    await flush();
    expect(calls).toHaveLength(2);
    stream.close();
  });

  it('401 avisa y no reconecta', async () => {
    const { calls, impl } = fakeFetch(() => new Response('{}', { status: 401 }));
    const onUnauthorized = vi.fn();
    const stream = openFetchEventStream({
      path: '/x',
      events: {},
      onUnauthorized,
      fetchImpl: impl,
    });
    await flush();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    stream.close();
  });

  it.each([403, 404])('%i avisa y deja de reconectar', async (status) => {
    const { calls, impl } = fakeFetch(() => new Response('{}', { status }));
    const onUnavailable = vi.fn();
    const stream = openFetchEventStream({
      path: '/x',
      events: {},
      onUnavailable,
      fetchImpl: impl,
    });
    await flush();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(onUnavailable).toHaveBeenCalledWith(status);
    expect(calls).toHaveLength(1);
    stream.close();
  });

  it('close() corta la conexión y no reconecta', async () => {
    const { calls, impl } = fakeFetch();
    const stream = openFetchEventStream({ path: '/x', events: {}, fetchImpl: impl });
    await flush();
    stream.close();
    expect(calls[0]?.signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls).toHaveLength(1);
  });

  it('restartFrom reabre ya, con otro Last-Event-ID, y la conexión vieja no entrega más', async () => {
    const { calls, impl } = fakeFetch();
    const received: number[] = [];
    const stream = openFetchEventStream({
      path: '/x',
      events: events((n) => received.push(n)),
      fetchImpl: impl,
    });
    await flush();
    stream.restartFrom(99);
    await flush();
    expect(calls).toHaveLength(2);
    expect(calls[0]?.signal.aborted).toBe(true);
    expect(calls[1]?.headers['Last-Event-ID']).toBe('99');
    calls[1]?.write('id: 100\nevent: foto\ndata: {"n":7}\n\n');
    await flush();
    expect(received).toEqual([7]);
    expect(stream.getLastEventId()).toBe('100');
    stream.close();
  });
});
