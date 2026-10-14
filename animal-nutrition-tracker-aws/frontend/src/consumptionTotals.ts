import type { LabelAmount } from './api/client';

export type TotalsCategory = 'mix' | 'dry' | 'wet' | 'water';

const CATEGORY_PATTERNS: Record<TotalsCategory, RegExp> = {
  mix: /mieszanka|mix/i,
  dry: /sucha|dry/i,
  wet: /mokra|wet/i,
  water: /woda|water/i,
};

const CATEGORIES = Object.keys(CATEGORY_PATTERNS) as TotalsCategory[];

export interface CategoryTotal {
  category: TotalsCategory;
  grams: number;
}

export interface ConsumptionTotals {
  categoryTotals: CategoryTotal[];
  other: LabelAmount[];
}

export function matchCategory(description: string): TotalsCategory | undefined {
  return CATEGORIES.find((category) => CATEGORY_PATTERNS[category].test(description));
}

export function computeConsumptionTotals(items: LabelAmount[]): ConsumptionTotals {
  const sums = new Map<TotalsCategory, number>();
  const other: LabelAmount[] = [];

  for (const item of items) {
    const category = matchCategory(item.description);
    if (category) {
      sums.set(category, (sums.get(category) ?? 0) + item.grams);
    } else {
      other.push(item);
    }
  }

  const categoryTotals = CATEGORIES.filter((category) => sums.has(category)).map((category) => ({
    category,
    grams: sums.get(category)!,
  }));

  return { categoryTotals, other };
}
