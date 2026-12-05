import { strings } from './strings';

/** What kind of prepared food an entry is. The user picks it; nobody types it. */
export const FOOD_TYPES = ['dry', 'wet', 'mix'] as const;
export type FoodType = (typeof FOOD_TYPES)[number];

/** The parts a mix is made of, in the order the form shows them. */
export const MIX_PARTS = ['dry', 'wet', 'water'] as const;
export type MixPart = (typeof MIX_PARTS)[number];
export type MixAmounts = Record<MixPart, number>;

const MIX_DESCRIPTION = /^mix (\d+)\/(\d+)\/(\d+)$/;

/**
 * The label stored with a prepared food entry. Totals and calories read the type and the ratio from the
 * label (see consumptionTotals.ts and nutritionTotals.ts), where a mix is `wet/water/dry`, so the form builds
 * it instead of asking the user to type it.
 */
export function foodDescription(type: FoodType, parts?: MixAmounts): string {
  if (type !== 'mix') return type;
  const grams = (part: MixPart) => Math.round(parts?.[part] ?? 0);
  return `mix ${grams('wet')}/${grams('water')}/${grams('dry')}`;
}

/** Shows a stored food label in words. Labels typed before this form existed are shown as they are. */
export function describeFood(description: string): string {
  if (description === 'dry' || description === 'wet') return strings.composer.foodTypes[description];
  const match = MIX_DESCRIPTION.exec(description);
  if (!match) return description;
  const [wet, water, dry] = match.slice(1).map(Number);
  const names = strings.composer.mixParts;
  const parts = [
    [dry, names.dry],
    [wet, names.wet],
    [water, names.water],
  ]
    .filter(([grams]) => (grams as number) > 0)
    .map(([grams, name]) => `${name} ${grams}`)
    .join(' · ');
  return parts ? `${strings.composer.foodTypes.mix} (${parts})` : strings.composer.foodTypes.mix;
}

/** Grams of food in a mix: only the parts switched on count. */
export function mixFoodGrams(present: Record<MixPart, boolean>, amounts: Record<MixPart, string>): number {
  return MIX_PARTS.reduce((sum, part) => sum + (present[part] ? Number(amounts[part]) || 0 : 0), 0);
}
