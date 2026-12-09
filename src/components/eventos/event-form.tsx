import { zodResolver } from '@hookform/resolvers/zod';
import { TriangleAlert } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { applyValidationErrors } from '@/features/axios/helpers/apply-validation-errors.helper';
import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { isPastDate } from '@/lib/event-date';
import { sanitizeSlugInput, slugify } from '@/lib/event-slug';
import { eventFormSchema } from '@/schemas/events/events.schema';
import type {
  EventFormOutput,
  EventFormValues,
  Evento,
  EventoBody,
} from '@/types/events/events.type';

const EMPTY: EventFormValues = { name: '', eventDate: '', description: '', slug: '' };

/** El 409 `Slug repetido` (`path: ['slug']`) se pone en el campo Enlace. */
function applySlugConflict(
  error: unknown,
  setError: (name: 'slug', error: { type: string; message: string }) => void,
): boolean {
  const info = getApiErrorInfo(error);
  if (info.kind !== 'server' || info.status !== 409) return false;
  const data = info.data;
  const isSlug =
    typeof data === 'object' &&
    data !== null &&
    'path' in data &&
    Array.isArray(data.path) &&
    data.path[0] === 'slug';
  if (!isSlug) return false;
  setError('slug', { type: 'server', message: info.message });
  return true;
}

/** Los campos que cambian, listos para el PATCH (el slug solo si el Admin lo tocó). */
function toPatchBody(values: EventFormOutput, evento: Evento): Partial<EventoBody> {
  const body: Partial<EventoBody> = {};
  if (values.name !== evento.name) body.name = values.name;
  if (values.eventDate !== evento.eventDate) body.eventDate = values.eventDate;
  if (values.description !== (evento.description ?? '')) body.description = values.description;
  if (values.slug !== '' && values.slug !== evento.slug) body.slug = values.slug;
  return body;
}

function toCreateBody(values: EventFormOutput): EventoBody {
  return {
    name: values.name,
    eventDate: values.eventDate,
    ...(values.description ? { description: values.description } : {}),
    ...(values.slug ? { slug: values.slug } : {}),
  };
}

interface EventFormProps {
  /** Si viene, se edita ese evento; si no, se crea uno. */
  evento?: Evento;
  /** Origen de la URL pública (`https://dominio`), para la vista previa. */
  origin: string;
  onSubmitCreate: (body: EventoBody) => Promise<unknown>;
  onSubmitUpdate: (body: Partial<EventoBody>) => Promise<unknown>;
  onSuccess: () => void;
  /** Todo error que no es de un campo (404, sin conexión…). */
  onError: (error: unknown) => void;
}

/**
 * Nombre, fecha, descripción y dirección (slug) de un evento. Al crear, la dirección es opcional
 * y se muestra la URL que saldría; al editar la dirección, avisa que los QR impresos dejan de servir.
 */
export function EventForm({
  evento,
  origin,
  onSubmitCreate,
  onSubmitUpdate,
  onSuccess,
  onError,
}: EventFormProps) {
  const form = useForm<EventFormValues, unknown, EventFormOutput>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: evento
      ? {
          name: evento.name,
          eventDate: evento.eventDate,
          description: evento.description ?? '',
          slug: evento.slug,
        }
      : EMPTY,
  });

  const [name, slug, eventDate] = useWatch({
    control: form.control,
    name: ['name', 'slug', 'eventDate'],
  });
  const datePassed = isPastDate(eventDate);
  const previewSlug = slug || slugify(name);
  const slugChanged = evento !== undefined && slug !== '' && slug !== evento.slug;

  const submit = async (values: EventFormOutput) => {
    try {
      if (evento) {
        const body = toPatchBody(values, evento);
        // Sin cambios: no hay nada que mandar (el PATCH pide al menos un campo).
        if (Object.keys(body).length > 0) await onSubmitUpdate(body);
      } else {
        await onSubmitCreate(toCreateBody(values));
      }
    } catch (error) {
      if (applyValidationErrors(error, form.setError)) return;
      if (applySlugConflict(error, form.setError)) return;
      onError(error);
      return;
    }
    onSuccess();
  };

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={(event) => void form.handleSubmit(submit)(event)}
        className="flex flex-col gap-4"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="text"
                  autoComplete="off"
                  placeholder="Fiesta de fin de año"
                  className="h-11"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="eventDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Fecha</FormLabel>
              <FormControl>
                <Input {...field} type="date" className="h-11" />
              </FormControl>
              {datePassed && (
                <FormDescription
                  role="note"
                  className="flex items-start gap-2 rounded-md bg-muted px-3 py-2 font-medium text-foreground"
                >
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  Esa fecha ya pasó. Revisá el año si el evento es próximo.
                </FormDescription>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descripción (opcional)</FormLabel>
              <FormControl>
                <Textarea {...field} rows={3} placeholder="Ej.: Salón principal, 7:00 p. m." />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="slug"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Enlace{evento ? '' : ' (opcional)'}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={evento ? undefined : 'Ej.: cena-2027'}
                  className="h-11"
                  onChange={(event) => field.onChange(sanitizeSlugInput(event.target.value))}
                />
              </FormControl>
              <FormDescription className="break-all" data-testid="slug-preview">
                {previewSlug
                  ? `${origin}/evento/${previewSlug}`
                  : `${origin}/evento/… (se arma con el nombre)`}
              </FormDescription>
              {slugChanged && (
                <p
                  role="note"
                  className="rounded-md border border-error/40 bg-error/10 px-3 py-2 text-sm font-medium text-error"
                >
                  Si cambiás el enlace, los QR impresos dejan de funcionar.
                </p>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="lg" disabled={form.formState.isSubmitting} className="w-full">
          {form.formState.isSubmitting ? 'Guardando…' : evento ? 'Guardar cambios' : 'Crear evento'}
        </Button>
      </form>
    </Form>
  );
}
