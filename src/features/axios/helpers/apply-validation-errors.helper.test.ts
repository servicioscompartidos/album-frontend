import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import { applyValidationErrors } from '@/features/axios/helpers/apply-validation-errors.helper';
import { apiErrorBody, axiosResponseError } from '@/test/axios-error';

interface ContactForm {
  nombre: string;
  contacto: { correo: string };
}

const validationError = (data: unknown) =>
  axiosResponseError(
    400,
    apiErrorBody(400, 'Datos inválidos', 'Revisa los campos marcados.', data),
  );

describe('applyValidationErrors', () => {
  it('mapea cada path del 400 a su campo de React Hook Form', () => {
    const { result } = renderHook(() =>
      useForm<ContactForm>({ defaultValues: { nombre: '', contacto: { correo: '' } } }),
    );
    let mapped = false;
    act(() => {
      mapped = applyValidationErrors(
        validationError([
          { path: 'nombre', message: 'Requerido' },
          { path: 'contacto.correo', message: 'Correo inválido' },
          { path: '', message: 'Problema general' },
        ]),
        result.current.setError,
      );
    });
    expect(mapped).toBe(true);
    expect(result.current.getFieldState('nombre').error?.message).toBe('Requerido');
    expect(result.current.getFieldState('contacto.correo').error?.message).toBe('Correo inválido');
  });

  it('devuelve false si no es un 400 de validación', () => {
    const { result } = renderHook(() => useForm<ContactForm>());
    const notFound = axiosResponseError(404, apiErrorBody(404, 'No encontrado', 'No existe.'));
    expect(applyValidationErrors(notFound, result.current.setError)).toBe(false);
    expect(applyValidationErrors(new Error('x'), result.current.setError)).toBe(false);
    expect(applyValidationErrors(validationError(null), result.current.setError)).toBe(false);
    expect(
      applyValidationErrors(
        validationError([{ path: '', message: 'Del objeto entero' }]),
        result.current.setError,
      ),
    ).toBe(false);
  });
});
