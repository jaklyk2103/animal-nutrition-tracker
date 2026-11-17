import type { Factors } from './api/client';

export function readNumberEnv(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

/** Used for animals that carry no factors of their own and as the starting point for new ones. */
export const DEFAULT_FACTORS: Factors = {
  kcalPer100gDry: readNumberEnv(import.meta.env.VITE_KCAL_PER_100G_DRY, 350),
  kcalPer100gWet: readNumberEnv(import.meta.env.VITE_KCAL_PER_100G_WET, 100),
  waterPercentDry: readNumberEnv(import.meta.env.VITE_WATER_PERCENT_DRY, 6),
  waterPercentWet: readNumberEnv(import.meta.env.VITE_WATER_PERCENT_WET, 75),
};
