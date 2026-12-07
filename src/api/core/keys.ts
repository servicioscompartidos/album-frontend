/** Query keys del módulo Core (único lugar donde se definen). */
export const coreKeys = {
  all: ['core'] as const,
  health: () => [...coreKeys.all, 'health'] as const,
  healthLive: () => [...coreKeys.all, 'health', 'live'] as const,
};
