import { useState } from 'react';

import { ResponsiveModal } from '@/components/ui/responsive-modal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { useUpdateDescriptionMutation } from '@/mutation/photos/photos.mutation';
import { DESCRIPTION_MAX, descripcionBodySchema } from '@/schemas/photos/photos.schema';

/** Editar la descripción de una foto propia (hasta 300 caracteres; vacía la quita). */
export function EditDescriptionModal({
  open,
  onOpenChange,
  slug,
  fotoId,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  fotoId: string;
  initial: string | null;
}) {
  const [value, setValue] = useState(initial ?? '');
  const mutation = useUpdateDescriptionMutation(slug, fotoId);
  const parsed = descripcionBodySchema.safeParse({ descripcion: value });
  const validation = parsed.success ? null : parsed.error.issues[0]?.message;

  const save = () => {
    if (!parsed.success) return;
    mutation.mutate(parsed.data, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <ResponsiveModal open={open} onOpenChange={onOpenChange} title="Editar descripción">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <label htmlFor="descripcion-foto" className="sr-only">
          Descripción de la foto
        </label>
        <Textarea
          id="descripcion-foto"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Contá qué pasa en la foto"
          rows={4}
          aria-invalid={Boolean(validation)}
        />
        <p className="text-right text-xs text-muted-foreground">
          {value.length}/{DESCRIPTION_MAX}
        </p>
        {(validation || mutation.isError) && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {validation ?? (mutation.error ? getApiErrorInfo(mutation.error).message : '')}
          </p>
        )}
        <Button type="submit" size="lg" disabled={!parsed.success || mutation.isPending}>
          {mutation.isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      </form>
    </ResponsiveModal>
  );
}
