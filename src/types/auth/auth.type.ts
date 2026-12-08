import type { z } from 'zod';

import type {
  authSessionDataSchema,
  loginBodySchema,
  sessionAdminSchema,
} from '@/schemas/auth/auth.schema';

/** Body de POST /api/auth/login (ya normalizado: usuario sin espacios y en minúsculas). */
export type LoginBody = z.infer<typeof loginBodySchema>;
/** Valores del formulario de login, tal como se escriben. */
export type LoginFormValues = z.input<typeof loginBodySchema>;
export type SessionAdmin = z.infer<typeof sessionAdminSchema>;
export type AuthSessionData = z.infer<typeof authSessionDataSchema>;
