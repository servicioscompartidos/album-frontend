import { Eye, EyeOff, Trash2 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatDateTime } from '@/lib/format';
import { authorLine } from '@/lib/photo-admin';
import { cn } from '@/lib/utils';
import type { FotoAdmin } from '@/types/photos/photos.type';

export interface PhotoRowHandlers {
  onOpen: (foto: FotoAdmin) => void;
  onToggleHidden: (foto: FotoAdmin) => void;
  onDelete: (foto: FotoAdmin) => void;
}

/** `10 dic 2026 · 10:42` */
function uploadedAt(foto: FotoAdmin): string {
  return formatDateTime(foto.createdAt).replace(', ', ' · ');
}

function Thumbnail({ foto, onOpen }: { foto: FotoAdmin; onOpen: (foto: FotoAdmin) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(foto)}
      aria-label={`Ver la foto de ${foto.autor.nombre}`}
      data-foto-id={foto.id}
      className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 md:size-14"
    >
      <img
        src={foto.urls.miniatura}
        alt=""
        width={64}
        height={64}
        loading="lazy"
        decoding="async"
        className="size-full object-cover"
      />
    </button>
  );
}

function Description({ foto }: { foto: FotoAdmin }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="flex flex-wrap items-center gap-2">
        {foto.descripcion ? (
          <span className="break-words">{foto.descripcion}</span>
        ) : (
          <span className="text-muted-foreground">Sin descripción</span>
        )}
        {foto.oculta && <Badge variant="secondary">Oculta</Badge>}
      </p>
      <p className="text-sm text-muted-foreground">{authorLine(foto)}</p>
    </div>
  );
}

function Actions({ foto, onToggleHidden, onDelete }: PhotoRowHandlers & { foto: FotoAdmin }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" onClick={() => onToggleHidden(foto)}>
        {foto.oculta ? <Eye /> : <EyeOff />}
        {foto.oculta ? 'Mostrar' : 'Ocultar'}
      </Button>
      <Button
        type="button"
        variant="destructive"
        onClick={() => onDelete(foto)}
        aria-label={`Eliminar la foto de ${foto.autor.nombre}`}
      >
        <Trash2 />
        Eliminar
      </Button>
    </div>
  );
}

/** Tabla en escritorio; en el celular, una tarjeta por foto. La oculta se ve atenuada y con la marca `Oculta`. */
export function PhotoModerationList({
  fotos,
  ...handlers
}: PhotoRowHandlers & { fotos: readonly FotoAdmin[] }) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <ul className="flex flex-col gap-3" aria-label="Fotos">
        {fotos.map((foto) => (
          <li
            key={foto.id}
            data-oculta={foto.oculta}
            className={cn(
              'flex flex-col gap-3 rounded-lg border bg-card p-4',
              foto.oculta && 'bg-muted/50',
            )}
          >
            <div className={cn('flex items-start gap-3', foto.oculta && 'opacity-70')}>
              <Thumbnail foto={foto} onOpen={handlers.onOpen} />
              <Description foto={foto} />
            </div>
            <p className="text-sm text-muted-foreground">{uploadedAt(foto)}</p>
            <Actions foto={foto} {...handlers} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-24 px-4">
              <span className="sr-only">Foto</span>
            </TableHead>
            <TableHead>Descripción</TableHead>
            <TableHead className="w-48">Subida</TableHead>
            <TableHead className="w-72">
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fotos.map((foto) => (
            <TableRow
              key={foto.id}
              data-oculta={foto.oculta}
              className={cn(foto.oculta && 'bg-muted/40')}
            >
              <TableCell className={cn('px-4 py-3', foto.oculta && 'opacity-70')}>
                <Thumbnail foto={foto} onOpen={handlers.onOpen} />
              </TableCell>
              <TableCell className={cn('whitespace-normal', foto.oculta && 'opacity-70')}>
                <Description foto={foto} />
              </TableCell>
              <TableCell className="text-sm text-muted-foreground tabular-nums">
                {uploadedAt(foto)}
              </TableCell>
              <TableCell className="py-2">
                <Actions foto={foto} {...handlers} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function PhotoModerationSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Cargando fotos">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-20 w-full" />
      ))}
    </div>
  );
}
