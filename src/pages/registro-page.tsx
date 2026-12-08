import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { CircleAlert, Info } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { LogoPlaceholder } from '@/components/layout/logo-placeholder';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { applyValidationErrors } from '@/features/axios/helpers/apply-validation-errors.helper';
import { IDENTIDAD_MASKED_LENGTH, maskIdentidad } from '@/lib/identidad';
import { resolveParticipantRedirect } from '@/lib/participant-redirect';
import { useRegisterMutation } from '@/mutation/participants/register.mutation';
import { registroBodySchema } from '@/schemas/participants/participants.schema';
import type { RegistroBody, RegistroFormValues } from '@/types/participants/participants.type';

interface RegistroAlert {
  title: string;
  message: string;
}

const labelClassName = 'text-xs font-bold tracking-widest text-brand uppercase';

/**
 * `/` sin registro en el teléfono: nombre e identidad (con máscara `0000-0000-00000`) y el aviso
 * de privacidad. Mobile first: arriba la franja azul-uno con el logo; desde tablet, dos columnas.
 */
export function RegistroPage() {
  const { redirect } = useSearch({ from: '/' });
  const navigate = useNavigate();
  const registerParticipant = useRegisterMutation();
  const [alert, setAlert] = useState<RegistroAlert | null>(null);

  const form = useForm<RegistroFormValues, unknown, RegistroBody>({
    resolver: zodResolver(registroBodySchema),
    defaultValues: { name: '', identidad: '' },
  });

  const onSubmit = async (values: RegistroBody) => {
    setAlert(null);
    try {
      await registerParticipant.mutateAsync(values);
    } catch (error) {
      // 400: cada error a su campo. 429, sin conexión y el resto: alerta en el formulario.
      if (applyValidationErrors(error, form.setError)) return;
      const { title, message } = getApiErrorInfo(error);
      setAlert({ title, message });
      return;
    }
    // Con el registro guardado, vuelve a la página del evento que se quería abrir; si no hay
    // (o no es una página del evento), se queda en `/`, que ahora muestra el listado.
    const target = resolveParticipantRedirect(redirect);
    if (target) await navigate({ href: target, replace: true });
    else if (redirect !== undefined) await navigate({ to: '/', search: {}, replace: true });
  };

  const isPending = registerParticipant.isPending || form.formState.isSubmitting;

  return (
    <main className="flex min-h-[calc(100svh-var(--env-banner-h))] flex-col bg-brand md:flex-row">
      <section className="relative overflow-hidden px-5 pt-6 pb-9 text-brand-foreground md:flex md:flex-1 md:flex-col md:justify-center md:p-10">
        <div
          aria-hidden="true"
          className="absolute -top-10 -right-24 h-[420px] w-64 -skew-x-[24.5deg] bg-secondary/45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-2 bg-brand-accent md:hidden"
        />
        <div className="relative z-10">
          <LogoPlaceholder />
          <p className="mt-8 mb-2.5 text-xs tracking-[0.28em] text-primary uppercase">Bienvenido</p>
          <h1 className="text-[32px] leading-[1.05] font-black tracking-wide uppercase md:text-5xl">
            Álbumes de los eventos
          </h1>
          <p className="mt-2.5 max-w-md text-sm leading-relaxed opacity-85 md:text-base">
            Registrate una sola vez y entrá a todos los eventos desde este teléfono.
          </p>
        </div>
      </section>

      <section className="flex-1 bg-card px-5 pt-7 pb-7 text-card-foreground md:flex md:flex-[0_0_440px] md:flex-col md:justify-center md:p-12">
        <h2 className="mb-1.5 text-xl font-black tracking-wide text-brand uppercase">Registrate</h2>
        <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
          Solo tu nombre y tu identidad. Con eso ya puedes subir fotos y participar en los sorteos.
        </p>

        <Form {...form}>
          <form
            noValidate
            onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
            className="flex flex-col gap-4"
          >
            {alert && (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertTitle>{alert.title}</AlertTitle>
                <AlertDescription>{alert.message}</AlertDescription>
              </Alert>
            )}

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelClassName}>Nombre</FormLabel>
                  <FormControl>
                    <Input {...field} autoComplete="name" className="h-12 text-base" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="identidad"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelClassName}>Identidad</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(event) => field.onChange(maskIdentidad(event.target.value))}
                      inputMode="numeric"
                      maxLength={IDENTIDAD_MASKED_LENGTH}
                      placeholder="0000-0000-00000"
                      autoComplete="off"
                      className="h-12 text-base"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <p className="flex items-start gap-2.5 rounded-lg bg-muted p-3 text-[13px] leading-snug text-foreground">
              <Info aria-hidden="true" className="mt-px size-4.5 shrink-0 text-secondary" />
              Las fotos que compartas serán visibles para los asistentes de los eventos.
            </p>

            <Button type="submit" size="lg" disabled={isPending} className="w-full">
              {isPending ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </Form>
      </section>
    </main>
  );
}
