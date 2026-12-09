import { Switch } from '@/components/ui/switch';
import { contactReason } from '@/lib/contact-reason';
import { cn } from '@/lib/utils';
import type { Contacto } from '@/types/contacts/contacts.type';

interface ContactActiveSwitchProps {
  contacto: Contacto;
  /** `true` al encender (reactivar), `false` al apagar (desactivar). */
  onToggle: (contacto: Contacto, active: boolean) => void;
  /** Id del participante con un cambio en curso: su switch queda deshabilitado. */
  pendingId: string | null;
}

/**
 * Estado de una fila: el switch con su texto. La excepción manda: "Activo" pasa casi inadvertido y
 * "Desactivado" se destaca, con su motivo y fecha debajo.
 */
export function ContactActiveSwitch({ contacto, onToggle, pendingId }: ContactActiveSwitchProps) {
  const active = contacto.status === 'activo';
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2.5">
        <Switch
          checked={active}
          disabled={pendingId === contacto.id}
          onCheckedChange={(next) => onToggle(contacto, next)}
          aria-label={active ? `Desactivar a ${contacto.name}` : `Activar a ${contacto.name}`}
        />
        <span
          className={cn(
            'text-sm',
            active ? 'text-muted-foreground' : 'font-medium text-foreground',
          )}
          aria-hidden
        >
          {active ? 'Activo' : 'Desactivado'}
        </span>
      </div>
      {!active && <p className="text-sm text-muted-foreground">{contactReason(contacto)}</p>}
    </div>
  );
}
