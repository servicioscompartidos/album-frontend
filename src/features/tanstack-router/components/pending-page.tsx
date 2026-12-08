/** Se muestra mientras una ruta resuelve su `beforeLoad` / `loader` (por ejemplo, la sesión). */
export function PendingPage() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[calc(100svh-var(--env-banner-h))] items-center justify-center px-6 py-10 text-muted-foreground"
    >
      Cargando…
    </div>
  );
}
