/**
 * UUID v4 para el ID de subida de cada foto. Se genera una sola vez al agregar la foto a la cola y
 * se reutiliza en cada reintento (así el servidor no la duplica).
 *
 * `crypto.randomUUID` solo existe en contextos seguros (HTTPS o localhost): hasta que producción
 * tenga HTTPS (fase 5) no se puede depender de él. Sin él, se arma el UUID con
 * `crypto.getRandomValues` (que sí está en HTTP).
 */
export function newUploadId(cryptoApi: Crypto = globalThis.crypto): string {
  if (typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID();
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  // Versión 4 (0100xxxx) y variante RFC 4122 (10xxxxxx).
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
