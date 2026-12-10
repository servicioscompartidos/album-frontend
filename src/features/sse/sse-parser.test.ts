import { describe, expect, it } from 'vitest';

import { SseParser } from '@/features/sse/sse-parser';

describe('SseParser', () => {
  it('arma un mensaje con event, id y data', () => {
    const parser = new SseParser();
    const result = parser.push('id: 7\nevent: foto-nueva\ndata: {"a":1}\n\n');
    expect(result.messages).toEqual([{ event: 'foto-nueva', data: '{"a":1}', id: '7' }]);
    expect(result.lastEventId).toBe('7');
  });

  it('une un evento partido entre varios trozos, incluso en medio de una línea', () => {
    const parser = new SseParser();
    expect(parser.push('id: 1\nev').messages).toEqual([]);
    expect(parser.push('ent: x\nda').messages).toEqual([]);
    expect(parser.push('ta: hola\n').messages).toEqual([]);
    expect(parser.push('\n').messages).toEqual([{ event: 'x', data: 'hola', id: '1' }]);
  });

  it('entrega varios eventos de un mismo trozo, en orden', () => {
    const parser = new SseParser();
    const { messages } = parser.push(
      'id: 1\nevent: a\ndata: 1\n\nid: 2\nevent: b\ndata: 2\n\nid: 3\nevent: c\ndata: 3\n\n',
    );
    expect(messages.map((message) => [message.event, message.id])).toEqual([
      ['a', '1'],
      ['b', '2'],
      ['c', '3'],
    ]);
  });

  it('ignora los comentarios (: ping) y no entrega mensajes sin data', () => {
    const parser = new SseParser();
    expect(parser.push(': ping\n\n').messages).toEqual([]);
    expect(parser.push('event: reset\n\n').messages).toEqual([]);
    expect(parser.push(': ping\nevent: a\ndata: 1\n\n').messages).toHaveLength(1);
  });

  it('lee retry: solo si son dígitos', () => {
    const parser = new SseParser();
    expect(parser.push('retry: 3000\n\n').retry).toBe(3000);
    expect(parser.push('retry: abc\n\n').retry).toBeNull();
    expect(parser.push('retry: 12x\n\n').retry).toBeNull();
  });

  it('une varias líneas data con \\n y quita solo un espacio inicial', () => {
    const parser = new SseParser();
    const { messages } = parser.push('data: uno\ndata:  dos\ndata\n\n');
    expect(messages[0]?.data).toBe('uno\n dos\n');
  });

  it('acepta \\r\\n y \\r como fin de línea, también partidos entre trozos', () => {
    const parser = new SseParser();
    expect(parser.push('event: a\r\ndata: 1\r\n\r\n').messages).toHaveLength(1);
    expect(parser.push('event: b\rdata: 2\r\r').messages).toEqual([
      { event: 'b', data: '2', id: null },
    ]);
    const split = new SseParser();
    split.push('event: c\r');
    split.push('\ndata: 3\r');
    expect(split.push('\n\r\n').messages).toEqual([{ event: 'c', data: '3', id: null }]);
  });

  it('el id persiste entre mensajes (last event id) y el evento por defecto es message', () => {
    const parser = new SseParser();
    parser.push('id: 5\ndata: a\n\n');
    expect(parser.push('data: b\n\n').messages).toEqual([{ event: 'message', data: 'b', id: '5' }]);
  });

  it('informa el id aunque su mensaje todavía no esté completo', () => {
    const parser = new SseParser();
    expect(parser.push('id: 9\nevent: a\n').lastEventId).toBe('9');
  });

  it('ignora un id con NUL y los campos desconocidos', () => {
    const parser = new SseParser();
    const result = parser.push('id: a\0b\nfoo: bar\ndata: x\n\n');
    expect(result.messages).toEqual([{ event: 'message', data: 'x', id: null }]);
  });
});
