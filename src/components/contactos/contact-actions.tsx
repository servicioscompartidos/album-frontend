import { MoreVertical, Pencil, Power, PowerOff, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Contacto } from '@/types/contacts/contacts.type';

export interface ContactActionHandlers {
  onEdit: (contacto: Contacto) => void;
  onDeactivate: (contacto: Contacto) => void;
  onReactivate: (contacto: Contacto) => void;
  onDelete: (contacto: Contacto) => void;
}

/** Menú de acciones de un contacto: Editar, Desactivar o Reactivar, Eliminar. */
export function ContactActions({
  contacto,
  onEdit,
  onDeactivate,
  onReactivate,
  onDelete,
}: ContactActionHandlers & { contacto: Contacto }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Acciones de ${contacto.name}`}>
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem
          className="min-h-11 text-base md:min-h-8 md:text-sm"
          onSelect={() => onEdit(contacto)}
        >
          <Pencil /> Editar
        </DropdownMenuItem>
        {contacto.status === 'activo' ? (
          <DropdownMenuItem
            className="min-h-11 text-base md:min-h-8 md:text-sm"
            onSelect={() => onDeactivate(contacto)}
          >
            <PowerOff /> Desactivar
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            className="min-h-11 text-base md:min-h-8 md:text-sm"
            onSelect={() => onReactivate(contacto)}
          >
            <Power /> Reactivar
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className="min-h-11 text-base md:min-h-8 md:text-sm"
          onSelect={() => onDelete(contacto)}
        >
          <Trash2 /> Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
