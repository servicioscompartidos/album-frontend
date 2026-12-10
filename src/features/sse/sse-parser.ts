/** Un mensaje SSE ya armado (lo que `EventSource` entrega como `MessageEvent`). */
export interface SseMessage {
  /** `event:`; `message` si el servidor no lo manda. */
  event: string;
  /** `data:` (varias líneas `data:` se unen con `\n`). */
  data: string;
  /** `id:` de este mensaje, si lo trae. */
  id: string | null;
}

/** Lo que va saliendo del parser: mensajes, y cambios del `retry:` y del último `id:`. */
export interface SseParseResult {
  messages: SseMessage[];
  /** Último `retry:` válido (milisegundos) visto en este trozo. */
  retry: number | null;
  /** Último `id:` visto en este trozo, aunque su mensaje todavía no esté completo. */
  lastEventId: string | null;
}

/**
 * Parser del formato `text/event-stream` (https://html.spec.whatwg.org/multipage/server-sent-events.html),
 * hecho a mano porque el stream se lee con `fetch` (que sí puede mandar `X-Device-Token`).
 * Recibe el texto en trozos de cualquier tamaño (un evento puede llegar partido entre dos trozos,
 * y un trozo puede traer varios eventos) y devuelve los mensajes completos.
 * - Líneas terminadas en `\n`, `\r` o `\r\n`; una línea vacía cierra el mensaje.
 * - Los comentarios (`: ping`) se ignoran.
 * - `id:` con un NUL se ignora; `retry:` solo vale si son dígitos.
 * - Un mensaje sin `data:` no se entrega (como hace `EventSource`).
 */
export class SseParser {
  private buffer = '';
  private skipLeadingLf = false;
  private event = '';
  private data: string[] = [];
  private hasData = false;
  private id: string | null = null;

  push(chunk: string): SseParseResult {
    const result: SseParseResult = { messages: [], retry: null, lastEventId: null };
    let text = this.buffer + chunk;
    this.buffer = '';

    // Un `\r` al final del trozo anterior ya cerró su línea: el `\n` que sigue es parte del `\r\n`.
    if (this.skipLeadingLf && text.startsWith('\n')) text = text.slice(1);
    this.skipLeadingLf = false;

    let start = 0;
    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (char !== '\n' && char !== '\r') continue;
      this.line(text.slice(start, index), result);
      if (char === '\r') {
        if (text[index + 1] === '\n') index += 1;
        else if (index + 1 === text.length) this.skipLeadingLf = true;
      }
      start = index + 1;
    }
    this.buffer = text.slice(start);
    return result;
  }

  private line(line: string, result: SseParseResult): void {
    if (line === '') {
      this.dispatch(result);
      return;
    }
    if (line.startsWith(':')) return;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);

    switch (field) {
      case 'event':
        this.event = value;
        break;
      case 'data':
        this.data.push(value);
        this.hasData = true;
        break;
      case 'id':
        if (!value.includes('\0')) {
          this.id = value;
          result.lastEventId = value;
        }
        break;
      case 'retry':
        if (/^\d+$/.test(value)) result.retry = Number(value);
        break;
      default:
        break;
    }
  }

  private dispatch(result: SseParseResult): void {
    if (this.hasData) {
      result.messages.push({
        event: this.event === '' ? 'message' : this.event,
        data: this.data.join('\n'),
        id: this.id,
      });
    }
    // El `id` persiste entre mensajes (es el "last event ID"); lo demás se reinicia.
    this.event = '';
    this.data = [];
    this.hasData = false;
  }
}
