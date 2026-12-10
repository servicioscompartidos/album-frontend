import { Link } from '@tanstack/react-router';
import { Camera, Images } from 'lucide-react';

import { Button } from '@/components/ui/button';

/** `/evento/$slug/album`: el álbum del evento. Las fotos llegan en la feature 3. */
export function EventoAlbumPage({ slug }: { slug: string }) {
  return (
    <section className="flex flex-col gap-4 pb-24 md:pb-0">
      <h1 className="text-2xl font-black tracking-wide uppercase md:text-3xl">Álbum</h1>
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
        <Images aria-hidden="true" className="size-8 text-muted-foreground" />
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          Acá van a aparecer las fotos del evento.
        </p>
      </div>
      {/* En el celular flota abajo, al alcance del pulgar. */}
      <div className="fixed inset-x-4 bottom-4 z-30 md:static md:inset-auto">
        <Button asChild size="lg" className="w-full shadow-lg md:w-auto md:shadow-none">
          <Link to="/evento/$slug/subir" params={{ slug }}>
            <Camera />
            Subir fotos
          </Link>
        </Button>
      </div>
    </section>
  );
}
