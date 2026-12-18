import { createLocalAdapter } from './localAdapter';
import type { StorageAdapter } from './types';

export type { StorageAdapter };

/** Swap this for a remote adapter when a backend is added. */
export const storage: StorageAdapter = createLocalAdapter();
