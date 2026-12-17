import { CATEGORIES, type Category, type Goal, type Transaction, type WorldProgress } from './types';

export interface WorldBuildingSpec {
  id: string;
  category: Category;
  label: string;
  buildingName: string;
  description: string;
  slotIndex: number;
  color: string;
  accentColor: string;
  unlocked: boolean;
  confirmedCount: number;
}

export interface WorldDecorSpec {
  id: string;
  name: string;
  requiredReviews: number;
  unlocked: boolean;
  kind: 'trees' | 'lamps' | 'park' | 'windmill' | 'fountain';
}

export const CATEGORY_BUILDING_META: Record<
  Category,
  { buildingName: string; description: string; color: string; accentColor: string }
> = {
  Food: {
    buildingName: 'Neighborhood Café',
    description: 'Warm espresso bar & awning unlocked by reviewing food receipts.',
    color: '#F5E6D3',
    accentColor: '#C65D50',
  },
  Transport: {
    buildingName: 'Transit Canopy Hub',
    description: 'Yellow station canopy & mini-bus bay representing rides and commutes.',
    color: '#DDE8D3',
    accentColor: '#163D2B',
  },
  Shopping: {
    buildingName: 'Corner Shop',
    description: 'Market storefront for everyday essentials and retail finds.',
    color: '#FFFFFF',
    accentColor: '#F5D578',
  },
  Education: {
    buildingName: 'Community Library',
    description: 'Quiet brick-and-cream reading hall for books and courses.',
    color: '#F0EAD6',
    accentColor: '#28784F',
  },
  Bills: {
    buildingName: 'Civic Utility House',
    description: 'Tidy powerhouse keeping airtime, data, and power clear.',
    color: '#E8EBE1',
    accentColor: '#647569',
  },
  Leisure: {
    buildingName: 'Sports Pitch & Park',
    description: 'Turf field with bleachers and palms for downtime and cinema nights.',
    color: '#C7DEC0',
    accentColor: '#28784F',
  },
  Health: {
    buildingName: 'Wellness Clinic',
    description: 'Sunlit apothecary and care corner.',
    color: '#FFFFFF',
    accentColor: '#28784F',
  },
  Other: {
    buildingName: 'Cozy Townhouse',
    description: 'Warm residential cottage for miscellaneous reviewed items.',
    color: '#F8F7F0',
    accentColor: '#D5F77A',
  },
};

export function deriveWorldState(
  transactions: Transaction[],
  progress: WorldProgress,
  goal: Goal | null
): {
  level: number;
  reviewedUniqueCount: number;
  nextMilestone: number;
  buildings: WorldBuildingSpec[];
  decorations: WorldDecorSpec[];
  goalFountainUnlocked: boolean;
} {
  const reviewedUniqueCount = progress.reviewedUniqueIds.length;
  const level = 1 + Math.floor(reviewedUniqueCount / 3);
  const nextMilestone = level * 3;

  const confirmedCounts = CATEGORIES.reduce(
    (acc, c) => {
      acc[c] = 0;
      return acc;
    },
    {} as Record<Category, number>
  );

  for (const tx of transactions) {
    if (tx.reviewStatus === 'confirmed' && tx.category && !tx.excluded) {
      confirmedCounts[tx.category] += 1;
    }
  }

  const buildings: WorldBuildingSpec[] = CATEGORIES.map((category, idx) => {
    const meta = CATEGORY_BUILDING_META[category];
    return {
      id: `building-${category.toLowerCase()}`,
      category,
      label: category,
      buildingName: meta.buildingName,
      description: meta.description,
      slotIndex: idx,
      color: meta.color,
      accentColor: meta.accentColor,
      unlocked: confirmedCounts[category] > 0,
      confirmedCount: confirmedCounts[category],
    };
  });

  const goalFountainUnlocked =
    goal !== null && goal.targetMinor > 0 && goal.savedMinor * 2 >= goal.targetMinor;

  const decorations: WorldDecorSpec[] = [
    {
      id: 'decor-trees',
      name: 'Olive & Palm Grove',
      requiredReviews: 1,
      unlocked: reviewedUniqueCount >= 1,
      kind: 'trees',
    },
    {
      id: 'decor-lamps',
      name: 'Warm Street Lamps',
      requiredReviews: 3,
      unlocked: reviewedUniqueCount >= 3,
      kind: 'lamps',
    },
    {
      id: 'decor-park',
      name: 'Cobblestone Plaza',
      requiredReviews: 6,
      unlocked: reviewedUniqueCount >= 6,
      kind: 'park',
    },
    {
      id: 'decor-windmill',
      name: 'Breeze Tower',
      requiredReviews: 10,
      unlocked: reviewedUniqueCount >= 10,
      kind: 'windmill',
    },
  ];

  return {
    level,
    reviewedUniqueCount,
    nextMilestone,
    buildings,
    decorations,
    goalFountainUnlocked,
  };
}
