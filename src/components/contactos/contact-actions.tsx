import { MoreVertical, Pencil, Trash2 } from 'lucide-react';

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
  onDelete: (contacto: Contacto) => void;
}

/** Menú de acciones de un contacto: Editar y Eliminar. */
export function ContactActions({
  contacto,
  onEdit,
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
