import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import { ApiClientError } from '@/api/client';
import { applyValidationErrors } from '@/api/error-helpers';

interface ContactForm {
  nombre: string;
  contacto: { correo: string };
}

function validationError(data: unknown): ApiClientError {
  return new ApiClientError({
    statusCode: 400,
    title: 'Datos inválidos',
    message: 'Revisa los campos marcados.',
    data,
    kind: 'server',
  });
}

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
    const notFound = new ApiClientError({
      statusCode: 404,
      title: 'No encontrado',
      message: 'No existe.',
      kind: 'server',
    });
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
