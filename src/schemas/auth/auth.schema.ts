/**
 * Esquemas de autenticación (módulo Core), copiados de `album-backend/docs/api/contratos.md`,
 * sección "Fase 3: autenticación" (#fase-3-autenticación), que a su vez los copia textual de
 * `src/modules/core/validators.ts` del backend. Si el contrato cambia, se actualiza esta copia
 * (y los mocks de src/mocks/handlers/auth.handlers.ts).
 */
import { z } from 'zod';

/**
 * Usuario del Admin, normalizado como se guarda en `admin_users.username`:
 * sin espacios en los extremos y en minúsculas (" Admin " entra como "admin").
 */
export const usernameSchema = z
  .string({ message: 'Escribí tu usuario' })
  .trim()
  .toLowerCase()
  .min(1, { message: 'Escribí tu usuario' });

/** Body de POST /api/auth/login */
export const loginBodySchema = z.object(
  {
    username: usernameSchema,
    // La contraseña no se recorta ni se normaliza: se compara tal cual.
    password: z
      .string({ message: 'Escribí tu contraseña' })
      .min(1, { message: 'Escribí tu contraseña' }),
  },
  { message: 'Enviá el usuario y la contraseña' },
);

/** El Admin con sesión. */
export const sessionAdminSchema = z.object({
  id: z.uuid(),
  username: z.string(),
});

/** `data` de POST /api/auth/login y de GET /api/auth/me */
export const authSessionDataSchema = z.object({
  admin: sessionAdminSchema,
  /** Cuándo vence la sesión (ISO 8601 en UTC): 12 horas después del login. */
  expiresAt: z.iso.datetime(),
});

// ---------------------------------------------------------------------------
// Propios del frontend (no son del contrato)
// ---------------------------------------------------------------------------

/**
 * Search params de /admin/login: `redirect` es la ruta a la que volver después de entrar.
 * Es opcional y, si viene con otro tipo, se ignora. Que sea una ruta interna lo decide
 * `resolveLoginRedirect` (src/lib/login-redirect.ts).
 */
export const loginSearchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
});
