import { useSyncExternalStore } from 'react';
import type { SimHost } from './SimHost';

export function useHostVersion(host: SimHost): number {
  return useSyncExternalStore(host.subscribe, host.getVersion);
}

export function useWorldVersion(host: SimHost): number {
  return useSyncExternalStore(host.subscribe, host.getWorldVersion);
}
