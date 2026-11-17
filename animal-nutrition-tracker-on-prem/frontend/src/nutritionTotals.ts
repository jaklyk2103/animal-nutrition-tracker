import type { LabelAmount, SnackAmount } from './api/client';
import { matchCategory } from './consumptionTotals';
import { DEFAULT_FACTORS } from './nutritionConfig';
import type { Factors } from './api/client';
import { kcalPerPieceFor } from './snackCatalog';

export interface NutritionSummary {
  calories: number;
  fluidMl: number;
}

interface Contribution {
  calories: number;
  fluidMl: number;
}

const MIX_RATIO_PATTERN = /(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)/;

function dryContribution(grams: number, f: Factors): Contribution {
  return {
    calories: (grams * f.kcalPer100gDry) / 100,
    fluidMl: (grams * f.waterPercentDry) / 100,
  };
}

function wetContribution(grams: number, f: Factors): Contribution {
  return {
    calories: (grams * f.kcalPer100gWet) / 100,
    fluidMl: (grams * f.waterPercentWet) / 100,
  };
}

function waterContribution(grams: number): Contribution {
  return { calories: 0, fluidMl: grams };
}

function mixContribution(description: string, grams: number, f: Factors): Contribution {
  const match = description.match(MIX_RATIO_PATTERN);
  if (!match) {
    return { calories: 0, fluidMl: 0 };
  }

  const [wetPart, waterPart, dryPart] = match.slice(1).map(Number);
  const total = wetPart + waterPart + dryPart;
  if (total === 0) {
    return { calories: 0, fluidMl: 0 };
  }

  const wetGrams = (grams * wetPart) / total;
  const waterGrams = (grams * waterPart) / total;
  const dryGrams = (grams * dryPart) / total;

  return sumContributions([wetContribution(wetGrams, f), waterContribution(waterGrams), dryContribution(dryGrams, f)]);
}

function sumContributions(contributions: Contribution[]): Contribution {
  return contributions.reduce(
    (acc, c) => ({ calories: acc.calories + c.calories, fluidMl: acc.fluidMl + c.fluidMl }),
    { calories: 0, fluidMl: 0 }
  );
}

function foodItemContribution(item: LabelAmount, f: Factors): Contribution {
  const category = matchCategory(item.description);
  switch (category) {
    case 'dry':
      return dryContribution(item.grams, f);
    case 'wet':
      return wetContribution(item.grams, f);
    case 'mix':
      return mixContribution(item.description, item.grams, f);
    case 'water':
      return waterContribution(item.grams);
    default:
      return { calories: 0, fluidMl: 0 };
  }
}

function drinkItemContribution(item: LabelAmount, f: Factors): Contribution {
  const category = matchCategory(item.description);
  switch (category) {
    case 'dry':
      return dryContribution(item.grams, f);
    case 'wet':
      return wetContribution(item.grams, f);
    case 'mix':
      return mixContribution(item.description, item.grams, f);
    default:
      return waterContribution(item.grams);
  }
}

function snackItemContribution(item: SnackAmount): Contribution {
  return { calories: kcalPerPieceFor(item.description) * item.pieceCount, fluidMl: 0 };
}

export function computeNutritionSummary(
  food: LabelAmount[],
  drink: LabelAmount[],
  snacks: SnackAmount[] = [],
  factors: Factors = DEFAULT_FACTORS
): NutritionSummary {
  const contributions = [
    ...food.map((item) => foodItemContribution(item, factors)),
    ...drink.map((item) => drinkItemContribution(item, factors)),
    ...snacks.map(snackItemContribution),
  ];
  const { calories, fluidMl } = sumContributions(contributions);
  return { calories: Math.round(calories), fluidMl: Math.round(fluidMl) };
}
