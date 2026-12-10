import {
  AxiosError,
  AxiosHeaders,
  CanceledError,
  type InternalAxiosRequestConfig,
  type RawAxiosResponseHeaders,
} from 'axios';

const config = (): InternalAxiosRequestConfig => ({ headers: new AxiosHeaders(), url: '/x' });

/** Un AxiosError con respuesta (como el que lanza Axios ante un status ≥ 400). */
export function axiosResponseError(
  status: number,
  data: unknown,
  headers: RawAxiosResponseHeaders = {},
): AxiosError {
  const requestConfig = config();
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_RESPONSE',
    requestConfig,
    null,
    {
      status,
      statusText: '',
      headers,
      config: requestConfig,
      data,
    },
  );
}

/** Un AxiosError sin respuesta (red caída o timeout). */
export function axiosNetworkError(): AxiosError {
  return new AxiosError('Network Error', AxiosError.ERR_NETWORK, config(), null);
}

/** Cuerpo de un `ApiError` del backend. */
export function apiErrorBody(
  statusCode: number,
  title: string,
  message: string,
  data: unknown = null,
) {
  return { statusCode, title, message, success: false, data };
}

/** El error que lanza Axios cuando se aborta el request con un `AbortController`. */
export function axiosCanceledError(): CanceledError<unknown> {
  return new CanceledError();
}
