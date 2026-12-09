import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Plus, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { ContactForm } from '@/components/contactos/contact-form';
import { ContactList, ContactListSkeleton } from '@/components/contactos/contact-list';
import { ContactPagination } from '@/components/contactos/contact-pagination';
import { ContactSummary } from '@/components/contactos/contact-summary';
import {
  DeleteContactDialog,
  EditContactDialog,
  ReactivateContactDialog,
} from '@/components/contactos/contact-dialogs';
import { ImportButton, ImportDialog } from '@/components/contactos/import-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { getApiErrorInfo } from '@/features/axios/helpers/api-error.helper';
import { toastApiError } from '@/features/tanstack-query/query-client';
import { isReactivateConfirmationRequired } from '@/lib/contact-errors';
import { useContactImportTracker } from '@/mutation/contacts/contact-import';
import {
  useCreateContactMutation,
  useDeactivateContactMutation,
  useReactivateContactMutation,
} from '@/mutation/contacts/contacts.mutation';
import { contactsListOptions } from '@/queries/contacts/contacts.queries';
import { CONTACT_FILTERS } from '@/schemas/contacts/contacts.schema';
import type { Contacto, ContactosFilter } from '@/types/contacts/contacts.type';

const SEARCH_DEBOUNCE_MS = 300;

const FILTER_LABELS: Record<ContactosFilter, string> = {
  todos: 'Todos',
  activos: 'Activos',
  desactivados: 'Desactivados',
};

/**
 * `/admin/participantes`: resumen, alta en línea, filtro y búsqueda (en la URL), tabla (tarjetas en
 * móvil) con paginación del servidor, switch Activo por contacto, acciones (editar, eliminar) e importación de Excel o CSV.
 */
export function ContactosPage() {
  const {
    buscar = '',
    estado = 'todos',
    pagina = 1,
  } = useSearch({ from: '/admin/_panel/participantes' });
  const navigate = useNavigate({ from: '/admin/participantes' });

  const query = useQuery(contactsListOptions({ buscar: buscar || undefined, estado, pagina }));
  const createContact = useCreateContactMutation();
  const deactivate = useDeactivateContactMutation();
  const reactivate = useReactivateContactMutation();

  const [editing, setEditing] = useState<Contacto | null>(null);
  const [reactivating, setReactivating] = useState<Contacto | null>(null);
  const [deleting, setDeleting] = useState<Contacto | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  // El diálogo se puede cerrar mientras importa: el avance lo sigue la pantalla.
  useContactImportTracker();

  // Búsqueda con debounce de 300 ms: actualiza la URL y vuelve a la página 1.
  const [searchText, setSearchText] = useState(buscar);
  const [syncedBuscar, setSyncedBuscar] = useState(buscar);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(searchTimer.current), []);

  // Si la URL cambia por fuera (atrás, adelante), el campo la sigue.
  if (buscar !== syncedBuscar) {
    setSyncedBuscar(buscar);
    setSearchText(buscar);
  }

  const handleSearchChange = (value: string) => {
    setSearchText(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      const text = value.trim();
      setSyncedBuscar(text);
      void navigate({
        search: (previous) => ({ ...previous, buscar: text || undefined, pagina: undefined }),
        replace: true,
      });
    }, SEARCH_DEBOUNCE_MS);
  };

  const goToPage = (next: number) =>
    void navigate({ search: (previous) => ({ ...previous, pagina: next > 1 ? next : undefined }) });

  const changeFilter = (value: string) => {
    const next = CONTACT_FILTERS.find((filter) => filter === value);
    if (!next) return; // ToggleGroup devuelve '' al soltar el activo: se ignora.
    void navigate({
      search: (previous) => ({
        ...previous,
        estado: next === 'todos' ? undefined : next,
        pagina: undefined,
      }),
    });
  };

  // Un solo cambio de estado a la vez por contacto: su switch queda deshabilitado mientras espera.
  const [pendingId, setPendingId] = useState<string | null>(null);

  const reactivateContact = async (contacto: Contacto) => {
    setPendingId(contacto.id);
    try {
      await reactivate.mutateAsync({ id: contacto.id });
    } catch (error) {
      // Si la API igual pide confirmación, se abre el mismo diálogo.
      if (isReactivateConfirmationRequired(error)) setReactivating(contacto);
      else toastApiError(error);
    } finally {
      setPendingId(null);
    }
  };

  const handleToggle = (contacto: Contacto, active: boolean) => {
    if (!active) {
      setPendingId(contacto.id);
      deactivate.mutate(contacto.id, { onSettled: () => setPendingId(null) });
      return;
    }
    // A un ganador se le pide confirmación antes (con el motivo); si cancela, queda apagado.
    if (contacto.deactivationKind === 'premio') {
      setReactivating(contacto);
      return;
    }
    void reactivateContact(contacto);
  };

  const data = query.data;
  const contactos = data?.contactos ?? [];
  const hasFilter = buscar.trim() !== '' || estado !== 'todos';

  let content;
  if (query.isError && !data) {
    const info = getApiErrorInfo(query.error);
    content = (
      <Alert variant="destructive">
        <AlertTitle>{info.title}</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          {info.message}
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Reintentar
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (!data) {
    content = <ContactListSkeleton />;
  } else if (contactos.length === 0) {
    content = (
      <p className="rounded-lg border bg-card px-4 py-10 text-center text-muted-foreground">
        {hasFilter
          ? 'No hay participantes que coincidan con la búsqueda.'
          : 'Todavía no hay participantes. Agregá uno o importá una lista.'}
      </p>
    );
  } else {
    content = (
      <ContactList
        contactos={contactos}
        isFetching={query.isFetching}
        onEdit={setEditing}
        onToggle={handleToggle}
        pendingId={pendingId}
        onDelete={setDeleting}
      />
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
            Lista general
          </p>
          <h1 className="text-2xl font-black tracking-wide uppercase md:text-3xl">Participantes</h1>
        </div>
        <ImportButton onClick={() => setImportOpen(true)} />
      </div>

      <ContactSummary resumen={data?.resumen} />

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
          <Plus className="size-4" aria-hidden /> Agregar participante
        </h2>
        <ContactForm
          layout="inline"
          submitLabel="Agregar participante"
          pendingLabel="Agregando…"
          resetOnSuccess
          onSubmit={(body) => createContact.mutateAsync(body)}
          onError={toastApiError}
        />
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <ToggleGroup
          type="single"
          variant="outline"
          value={estado}
          onValueChange={changeFilter}
          aria-label="Filtrar por estado"
          className="w-full md:w-auto"
        >
          {CONTACT_FILTERS.map((filter) => (
            <ToggleGroupItem
              key={filter}
              value={filter}
              className="h-11 flex-1 data-[state=on]:bg-brand data-[state=on]:text-brand-foreground data-[state=on]:hover:bg-brand data-[state=on]:hover:text-brand-foreground md:flex-none"
            >
              {FILTER_LABELS[filter]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="relative md:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={searchText}
            onChange={(event) => handleSearchChange(event.target.value)}
            placeholder="Buscar por nombre o identidad"
            aria-label="Buscar por nombre o identidad"
            maxLength={100}
            className="h-11 pl-9"
          />
        </div>
      </div>

      {content}

      {data && contactos.length > 0 && (
        <ContactPagination
          paginacion={data.paginacion}
          onPageChange={goToPage}
          disabled={query.isFetching}
        />
      )}

      <EditContactDialog contacto={editing} onClose={() => setEditing(null)} />
      <ReactivateContactDialog contacto={reactivating} onClose={() => setReactivating(null)} />
      <DeleteContactDialog contacto={deleting} onClose={() => setDeleting(null)} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </section>
  );
}
