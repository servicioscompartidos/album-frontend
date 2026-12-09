import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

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
import { applyValidationErrors } from '@/features/axios/helpers/apply-validation-errors.helper';
import { applyIdentityConflict } from '@/lib/contact-errors';
import { IDENTIDAD_MASKED_LENGTH, maskIdentidad } from '@/lib/identidad';
import { cn } from '@/lib/utils';
import { contactFormSchema } from '@/schemas/contacts/contacts.schema';
import type { ContactFormValues, ContactoBody } from '@/types/contacts/contacts.type';

interface ContactFormProps {
  defaultValues?: ContactFormValues;
  submitLabel: string;
  pendingLabel: string;
  /** Inline (alta: en una fila en escritorio) o apilado (edición, en un diálogo). */
  layout: 'inline' | 'stacked';
  /** Manda el contacto. Si falla, el 400 y el 409 de identidad se ponen en su campo. */
  onSubmit: (values: ContactoBody) => Promise<unknown>;
  /** Todo error que no es de un campo (404, sin conexión…). */
  onError?: (error: unknown) => void;
  /** Se llama con el contacto ya guardado, antes de limpiar el formulario. */
  onSuccess?: () => void;
  resetOnSuccess?: boolean;
  className?: string;
}

/**
 * Nombre e identidad (con la máscara `0000-0000-00000` del registro) de un contacto. Lo usan el
 * alta en línea y el diálogo de edición.
 */
export function ContactForm({
  defaultValues = { name: '', identidad: '' },
  submitLabel,
  pendingLabel,
  layout,
  onSubmit,
  onError,
  onSuccess,
  resetOnSuccess = false,
  className,
}: ContactFormProps) {
  const form = useForm<ContactFormValues, unknown, ContactoBody>({
    resolver: zodResolver(contactFormSchema),
    defaultValues,
  });

  const submit = async (values: ContactoBody) => {
    try {
      await onSubmit(values);
    } catch (error) {
      if (applyValidationErrors(error, form.setError)) return;
      if (applyIdentityConflict(error, form.setError)) return;
      onError?.(error);
      return;
    }
    if (resetOnSuccess) form.reset({ name: '', identidad: '' });
    onSuccess?.();
  };

  const isPending = form.formState.isSubmitting;
  const inline = layout === 'inline';

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={(event) => void form.handleSubmit(submit)(event)}
        className={cn(
          'flex flex-col gap-4',
          inline && 'md:flex-row md:items-start md:gap-3',
          className,
        )}
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className={cn(inline && 'md:w-64')}>
              <FormLabel>Nombre</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="words"
                  placeholder="Nombre y apellido"
                  className="h-11"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="identidad"
          render={({ field }) => (
            <FormItem className={cn(inline && 'md:w-52')}>
              <FormLabel>Identidad</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={IDENTIDAD_MASKED_LENGTH}
                  placeholder="0000-0000-00000"
                  className="h-11 tracking-wider"
                  onChange={(event) => field.onChange(maskIdentidad(event.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          disabled={isPending}
          className={cn('w-full', inline && 'md:mt-[1.625rem] md:w-auto')}
        >
          {isPending ? pendingLabel : submitLabel}
        </Button>
      </form>
    </Form>
  );
}
