import { ContactActions, type ContactActionHandlers } from '@/components/contactos/contact-actions';
import { ContactActiveSwitch } from '@/components/contactos/contact-active-switch';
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
import { cn } from '@/lib/utils';
import type { Contacto } from '@/types/contacts/contacts.type';

interface ContactListProps extends ContactActionHandlers {
  onToggle: (contacto: Contacto, active: boolean) => void;
  /** Contacto con un cambio de estado en curso. */
  pendingId: string | null;
  contactos: Contacto[];
  /** Mientras llega la página nueva se sigue viendo la anterior, atenuada. */
  isFetching: boolean;
}

/** Tabla en escritorio; en móvil, una tarjeta por contacto (mobile first). */
export function ContactList({
  contactos,
  isFetching,
  onToggle,
  pendingId,
  ...handlers
}: ContactListProps) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <ul
        className={cn('flex flex-col gap-3', isFetching && 'opacity-60')}
        aria-label="Participantes"
      >
        {contactos.map((contacto) => (
          <li
            key={contacto.id}
            className={cn(
              'flex items-start gap-2 rounded-lg border bg-card p-4',
              contacto.status === 'desactivado' && 'bg-muted/50',
            )}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="truncate font-medium">{contacto.name}</p>
              <p className="text-sm tracking-wider text-muted-foreground tabular-nums">
                {contacto.identidad}
              </p>
              <ContactActiveSwitch contacto={contacto} onToggle={onToggle} pendingId={pendingId} />
            </div>
            <ContactActions contacto={contacto} {...handlers} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className={cn('rounded-lg border bg-card', isFetching && 'opacity-60')}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-4">Nombre</TableHead>
            <TableHead>Identidad</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="w-14">
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {contactos.map((contacto) => (
            <TableRow
              key={contacto.id}
              className={cn(contacto.status === 'desactivado' && 'bg-muted/40')}
            >
              <TableCell className="px-4 py-3 font-medium">{contacto.name}</TableCell>
              <TableCell className="tracking-wider tabular-nums">{contacto.identidad}</TableCell>
              <TableCell>
                <ContactActiveSwitch
                  contacto={contacto}
                  onToggle={onToggle}
                  pendingId={pendingId}
                />
              </TableCell>
              <TableCell className="py-1">
                <ContactActions contacto={contacto} {...handlers} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Carga inicial de la lista. */
export function ContactListSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Cargando participantes">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  );
}
