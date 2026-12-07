import { setupServer } from 'msw/node';

import { handlers } from '@/mocks/handlers';

/** Servidor de MSW para las pruebas de vitest (modo node). */
export const server = setupServer(...handlers);
