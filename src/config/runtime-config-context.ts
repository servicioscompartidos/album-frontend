import { createContext, useContext } from 'react';

import { FALLBACK_RUNTIME_CONFIG, type RuntimeConfig } from '@/config/runtime-config';

export const RuntimeConfigContext = createContext<RuntimeConfig>(FALLBACK_RUNTIME_CONFIG);

export function useRuntimeConfig(): RuntimeConfig {
  return useContext(RuntimeConfigContext);
}
