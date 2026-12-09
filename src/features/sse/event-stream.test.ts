import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { openEventStream, streamEvent } from '@/features/sse/event-stream';
import { FakeEventSource } from '@/test/event-source';

const schema = z.object({ n: z.number() });

describe('openEventStream', () => {
  beforeEach(() => FakeEventSource.install());
  afterEach(() => vi.unstubAllGlobals());

  it('abre /api<path> con la cookie y entrega solo los datos que cumplen el esquema', () => {
    const onData = vi.fn();
    openEventStream({ path: '/x/eventos', events: { progreso: streamEvent(schema, onData) } });
    const source = FakeEventSource.last;
    expect(source.url).toBe('/api/x/eventos');
    expect(source.withCredentials).toBe(true);

    source.emit('progreso', { n: 1 });
    source.emit('progreso', { n: 'no' });
    source.emit('progreso', 'no es json');
    expect(onData).toHaveBeenCalledTimes(1);
    expect(onData).toHaveBeenCalledWith({ n: 1 });
    expect(source.readyState).toBe(FakeEventSource.CONNECTING);
  });

  it('cierra el EventSource al recibir el evento final (si no, se reconecta solo)', () => {
    const onFin = vi.fn();
    openEventStream({
      path: '/x/eventos',
      events: { fin: streamEvent(schema, onFin, { final: true }) },
    });
    const source = FakeEventSource.last;
    source.emit('fin', { n: 2 });
    expect(onFin).toHaveBeenCalledWith({ n: 2 });
    expect(source.readyState).toBe(FakeEventSource.CLOSED);
  });

  it('el cierre devuelto cierra el EventSource y deja de entregar eventos', () => {
    const onData = vi.fn();
    const close = openEventStream({
      path: '/x/eventos',
      events: { progreso: streamEvent(schema, onData) },
    });
    close();
    expect(FakeEventSource.last.readyState).toBe(FakeEventSource.CLOSED);
    FakeEventSource.last.emit('progreso', { n: 1 });
    expect(onData).not.toHaveBeenCalled();
  });

  it('avisa con onClosed solo si el navegador ya no va a reconectar', () => {
    const onClosed = vi.fn();
    openEventStream({ path: '/x/eventos', events: {}, onClosed });
    FakeEventSource.last.fail(false);
    expect(onClosed).not.toHaveBeenCalled();
    FakeEventSource.last.fail(true);
    expect(onClosed).toHaveBeenCalledTimes(1);
  });
});
