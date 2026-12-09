/** Boleto del participante con tres dígitos como mínimo (`12` → `#012`, `1234` → `#1234`). */
export function formatTicket(boleto: number): string {
  return `#${String(boleto).padStart(3, '0')}`;
}
