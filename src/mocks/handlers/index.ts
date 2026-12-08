import { authHandlers } from '@/mocks/handlers/auth.handlers';
import { healthHandlers } from '@/mocks/handlers/health.handlers';

export const handlers = [...healthHandlers, ...authHandlers];
