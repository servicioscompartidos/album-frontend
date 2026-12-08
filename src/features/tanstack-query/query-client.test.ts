import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';

import { UnexpectedResponseError } from '@/features/axios/helpers/api-response.helper';
import { createQueryClient, retryDelay, shouldRetry } from '@/features/tanstack-query/query-client';
import { apiErrorBody, axiosNetworkError, axiosResponseError } from '@/test/axios-error';

const error = (status: number) => axiosResponseError(status, apiErrorBody(status, 't', 'm'));

describe('reglas de reintento', () => {
  it('no reintenta los 4xx', () => {
    expect(shouldRetry(0, error(400))).toBe(false);
    expect(shouldRetry(0, error(401))).toBe(false);
    expect(shouldRetry(0, error(404))).toBe(false);
  });

  it('reintenta hasta 3 veces los errores de red y los 5xx', () => {
    expect(shouldRetry(0, axiosNetworkError())).toBe(true);
    expect(shouldRetry(2, error(500))).toBe(true);
    expect(shouldRetry(3, error(503))).toBe(false);
  });

  it('no reintenta respuestas que no cumplen el contrato', () => {
    expect(shouldRetry(0, new UnexpectedResponseError(200, 'x'))).toBe(false);
  });

  it('espera cada vez más', () => {
    expect(retryDelay(0)).toBeLessThan(retryDelay(1));
    expect(retryDelay(1)).toBeLessThan(retryDelay(2));
  });
});

describe('toasts globales', () => {
  it('un error de una query muestra un toast con su title y message', async () => {
    const toastError = vi.spyOn(toast, 'error');
    const queryClient = createQueryClient();
    await queryClient
      .fetchQuery({ queryKey: ['x'], queryFn: () => Promise.reject(error(403)), retry: false })
      .catch(() => {});
    expect(toastError).toHaveBeenCalledWith('t', { description: 'm' });
  });

  it('meta.showToast = false lo silencia, y un 401 nunca muestra toast', async () => {
    const toastError = vi.spyOn(toast, 'error');
    const queryClient = createQueryClient();
    await queryClient
      .fetchQuery({
        queryKey: ['a'],
        queryFn: () => Promise.reject(error(500)),
        retry: false,
        meta: { showToast: false },
      })
      .catch(() => {});
    await queryClient
      .fetchQuery({ queryKey: ['b'], queryFn: () => Promise.reject(error(401)), retry: false })
      .catch(() => {});
    expect(toastError).not.toHaveBeenCalled();
  });

  it('sin respuesta muestra "Sin conexión"', async () => {
    const toastError = vi.spyOn(toast, 'error');
    const queryClient = createQueryClient();
    await queryClient
      .fetchQuery({
        queryKey: ['c'],
        queryFn: () => Promise.reject(axiosNetworkError()),
        retry: false,
      })
      .catch(() => {});
    expect(toastError).toHaveBeenCalledWith('Sin conexión', expect.anything());
  });
});
