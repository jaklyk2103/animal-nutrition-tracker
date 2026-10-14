import type { LabelAmount, SnackAmount } from './api/client';
import { matchCategory } from './consumptionTotals';
import { KCAL_PER_100G_DRY, KCAL_PER_100G_WET, WATER_PERCENT_DRY, WATER_PERCENT_WET } from './nutritionConfig';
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

function dryContribution(grams: number): Contribution {
  return {
    calories: (grams * KCAL_PER_100G_DRY) / 100,
    fluidMl: (grams * WATER_PERCENT_DRY) / 100,
  };
}

function wetContribution(grams: number): Contribution {
  return {
    calories: (grams * KCAL_PER_100G_WET) / 100,
    fluidMl: (grams * WATER_PERCENT_WET) / 100,
  };
}

function waterContribution(grams: number): Contribution {
  return { calories: 0, fluidMl: grams };
}

function mixContribution(description: string, grams: number): Contribution {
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

  return sumContributions([wetContribution(wetGrams), waterContribution(waterGrams), dryContribution(dryGrams)]);
}

function sumContributions(contributions: Contribution[]): Contribution {
  return contributions.reduce(
    (acc, c) => ({ calories: acc.calories + c.calories, fluidMl: acc.fluidMl + c.fluidMl }),
    { calories: 0, fluidMl: 0 }
  );
}

function foodItemContribution(item: LabelAmount): Contribution {
  const category = matchCategory(item.description);
  switch (category) {
    case 'dry':
      return dryContribution(item.grams);
    case 'wet':
      return wetContribution(item.grams);
    case 'mix':
      return mixContribution(item.description, item.grams);
    case 'water':
      return waterContribution(item.grams);
    default:
      return { calories: 0, fluidMl: 0 };
  }
}

function drinkItemContribution(item: LabelAmount): Contribution {
  const category = matchCategory(item.description);
  switch (category) {
    case 'dry':
      return dryContribution(item.grams);
    case 'wet':
      return wetContribution(item.grams);
    case 'mix':
      return mixContribution(item.description, item.grams);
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
  snacks: SnackAmount[] = []
): NutritionSummary {
  const contributions = [
    ...food.map(foodItemContribution),
    ...drink.map(drinkItemContribution),
    ...snacks.map(snackItemContribution),
  ];
  const { calories, fluidMl } = sumContributions(contributions);
  return { calories: Math.round(calories), fluidMl: Math.round(fluidMl) };
}
