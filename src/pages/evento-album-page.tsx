import { Images } from 'lucide-react';

/** `/evento/$slug/album`: el álbum del evento. Las fotos llegan en la feature 3. */
export function EventoAlbumPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-black tracking-wide uppercase md:text-3xl">Álbum</h1>
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
        <Images aria-hidden="true" className="size-8 text-muted-foreground" />
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          Acá van a aparecer las fotos del evento.
        </p>
      </div>
    </section>
  );
}
