import { Switch } from '@/components/ui/switch';
import type { Contacto } from '@/types/contacts/contacts.type';

interface ContactActiveSwitchProps {
  contacto: Contacto;
  /** `true` al encender (reactivar), `false` al apagar (desactivar). */
  onToggle: (contacto: Contacto, active: boolean) => void;
  /** Id del contacto con un cambio en curso: su switch queda deshabilitado. */
  pendingId: string | null;
}

/** Switch Activo / Desactivado de una fila, con su texto al lado. */
export function ContactActiveSwitch({ contacto, onToggle, pendingId }: ContactActiveSwitchProps) {
  const active = contacto.status === 'activo';
  return (
    <div className="flex items-center gap-2.5">
      <Switch
        checked={active}
        disabled={pendingId === contacto.id}
        onCheckedChange={(next) => onToggle(contacto, next)}
        aria-label={active ? `Desactivar a ${contacto.name}` : `Activar a ${contacto.name}`}
      />
      <span
        className={active ? 'text-sm font-bold text-success' : 'text-sm text-muted-foreground'}
        aria-hidden
      >
        {active ? 'Activo' : 'Desactivado'}
      </span>
    </div>
  );
}
