export function readNumberEnv(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export const KCAL_PER_100G_DRY = readNumberEnv(import.meta.env.VITE_KCAL_PER_100G_DRY, 350);
export const KCAL_PER_100G_WET = readNumberEnv(import.meta.env.VITE_KCAL_PER_100G_WET, 100);
export const WATER_PERCENT_DRY = readNumberEnv(import.meta.env.VITE_WATER_PERCENT_DRY, 6);
export const WATER_PERCENT_WET = readNumberEnv(import.meta.env.VITE_WATER_PERCENT_WET, 75);
