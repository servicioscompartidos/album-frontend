import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';

import { isApiClientError } from '@/api/client';
import { healthDataSchema, type HealthData, type HealthLiveData } from '@/api/contracts/core';
import { healthLiveQueryOptions, healthQueryOptions } from '@/api/core/health';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ENV_LABELS } from '@/config/runtime-config';
import { useRuntimeConfig } from '@/config/runtime-config-context';
import { formatUptime } from '@/lib/format';
import { cn } from '@/lib/utils';

type DbStatus = 'ok' | 'caida' | 'desconocido';

/** El 503 de base caída llega como ApiClientError con `data: { status: "degraded", db: "down", appEnv }`. */
function getDbStatus(query: UseQueryResult<HealthData>): DbStatus {
  if (query.data) return query.data.db === 'ok' ? 'ok' : 'caida';
  if (isApiClientError(query.error) && query.error.statusCode === 503) {
    const parsed = healthDataSchema.safeParse(query.error.data);
    if (parsed.success && parsed.data.db === 'down') return 'caida';
  }
  return 'desconocido';
}

function ErrorDetail({ error }: { error: unknown }) {
  const title = isApiClientError(error) ? error.title : 'Error';
  const message = isApiClientError(error) ? error.message : 'Ocurrió un error inesperado.';
  return (
    <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3">
      <p className="font-bold text-destructive">{title}</p>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function StatusBadge({ tone, children }: { tone: 'ok' | 'bad' | 'neutral'; children: ReactNode }) {
  return (
    <Badge
      className={cn(
        'px-3 py-1 text-sm font-bold',
        tone === 'ok' && 'bg-success-muted text-success',
        tone === 'bad' && 'bg-destructive text-destructive-foreground',
        tone === 'neutral' && 'bg-muted text-muted-foreground',
      )}
    >
      {children}
    </Badge>
  );
}

function StatusCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-xs font-bold tracking-widest text-secondary uppercase">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
    </Card>
  );
}

function ApiCard({ query }: { query: UseQueryResult<HealthLiveData> }) {
  return (
    <StatusCard title="API">
      {query.isPending ? (
        <>
          <Skeleton className="h-7 w-36 rounded-full" />
          <Skeleton className="h-5 w-48" />
        </>
      ) : query.isSuccess ? (
        <>
          <StatusBadge tone="ok">API en línea</StatusBadge>
          <p className="text-sm">
            Activa hace <span className="font-bold">{formatUptime(query.data.uptimeSeconds)}</span>
          </p>
        </>
      ) : (
        <>
          <StatusBadge tone="bad">API sin respuesta</StatusBadge>
          <ErrorDetail error={query.error} />
        </>
      )}
    </StatusCard>
  );
}

function DbCard({ query }: { query: UseQueryResult<HealthData> }) {
  const status = getDbStatus(query);
  return (
    <StatusCard title="Base de datos">
      {query.isPending ? (
        <Skeleton className="h-7 w-24 rounded-full" />
      ) : (
        <>
          <p className="flex items-center gap-2 text-sm">
            Estado:
            {status === 'ok' && <StatusBadge tone="ok">ok</StatusBadge>}
            {status === 'caida' && <StatusBadge tone="bad">caída</StatusBadge>}
            {status === 'desconocido' && <StatusBadge tone="neutral">sin datos</StatusBadge>}
          </p>
          {query.isError && <ErrorDetail error={query.error} />}
        </>
      )}
    </StatusCard>
  );
}

export function EstadoPage() {
  const { env } = useRuntimeConfig();
  const liveQuery = useQuery(healthLiveQueryOptions());
  const healthQuery = useQuery(healthQueryOptions());
  const isRefreshing = liveQuery.isFetching || healthQuery.isFetching;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-xs tracking-[0.28em] text-secondary uppercase">Diagnóstico</p>
          <h1 className="text-3xl font-black tracking-wide text-brand uppercase">
            Estado del sistema
          </h1>
        </div>
        <Button
          onClick={() => {
            void liveQuery.refetch();
            void healthQuery.refetch();
          }}
          disabled={isRefreshing}
          className="w-full md:w-auto"
        >
          <RotateCw className={cn(isRefreshing && 'animate-spin')} />
          Actualizar
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <ApiCard query={liveQuery} />
        <DbCard query={healthQuery} />
        <StatusCard title="Ambiente">
          <p className="text-lg font-bold">{ENV_LABELS[env]}</p>
          <p className="text-sm text-muted-foreground">
            Leído de <code>/config.json</code>: <code>{env}</code>
          </p>
        </StatusCard>
      </div>
    </section>
  );
}
