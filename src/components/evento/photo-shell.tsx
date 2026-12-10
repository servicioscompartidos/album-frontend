import { useQuery } from '@tanstack/react-query';
import { useNavigate, useRouter } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { LogoUnoBadge } from '@/components/brand/logo-uno';
import { TicketChip } from '@/components/evento/event-layout';
import { myEventOptions } from '@/queries/participants/participants.queries';
import { useAlbumLiveStore } from '@/store/album-live.store';

/**
 * Marco oscuro (`noche`) del detalle de una foto: cabecera con `← Álbum`, el logo y el chip del
 * boleto (cuando ya se sabe el evento). Si se llegó desde la grilla, `← Álbum` vuelve atrás y la
 * grilla queda donde estaba; si se llegó por un QR, va al álbum del evento.
 */
export function PhotoShell({ slug, children }: { slug: string | null; children: ReactNode }) {
  const router = useRouter();
  const navigate = useNavigate();
  const { data: evento } = useQuery({
    ...myEventOptions(slug ?? ''),
    enabled: Boolean(slug),
    meta: { showToast: false },
  });

  const back = () => {
    const fromAlbum = useAlbumLiveStore.getState().fromAlbum;
    useAlbumLiveStore.getState().setFromAlbum(false);
    if (fromAlbum) {
      router.history.back();
    } else if (slug) {
      void navigate({ to: '/evento/$slug/album', params: { slug } });
    } else {
      void navigate({ to: '/' });
    }
  };

  return (
    <div className="flex min-h-svh flex-col bg-noche text-white">
      <header className="sticky top-0 z-40 flex min-h-16 items-center gap-3 bg-noche/95 px-4 py-2 backdrop-blur">
        <button
          type="button"
          onClick={back}
          className="inline-flex h-11 items-center rounded-full px-3 text-sm font-bold outline-none hover:bg-white/10 focus-visible:ring-[3px] focus-visible:ring-white/60"
        >
          ← Álbum
        </button>
        <div className="flex-1" />
        {evento && <TicketChip slug={evento.slug} boleto={evento.boleto} />}
        <LogoUnoBadge size="sm" />
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col">{children}</main>
    </div>
  );
}
