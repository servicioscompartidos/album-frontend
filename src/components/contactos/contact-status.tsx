import { Badge } from '@/components/ui/badge';
import type { Contacto } from '@/types/contacts/contacts.type';

/** Estado del contacto: activo, desactivado a mano, o desactivado por ganar un premio. */
export function ContactStatusBadge({ contacto }: { contacto: Contacto }) {
  if (contacto.status === 'activo') {
    return <Badge className="bg-success-muted text-success">Activo</Badge>;
  }
  if (contacto.deactivationKind === 'premio') {
    // Amarillo con texto azul-uno (nunca texto blanco sobre amarillo).
    return <Badge>Ganó un premio</Badge>;
  }
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Desactivado
    </Badge>
  );
}
