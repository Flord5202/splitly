import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';

import { ExpenseCategory } from '@/data/storage';
import { type PaletteType } from '@/constants/theme';

export type CategoryMeta = {
  key: ExpenseCategory;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  color: string;
  soft: string;
};

type CategoryBase = Omit<CategoryMeta, 'soft'> & {
  softKey: keyof PaletteType;
};

const CATEGORY_BASE: CategoryBase[] = [
  {
    key: 'food',
    label: 'Еда',
    icon: 'restaurant-outline',
    color: '#E88652',
    softKey: 'foodSoft',
  },
  {
    key: 'transport',
    label: 'Транспорт',
    icon: 'airplane-outline',
    color: '#5A6CF3',
    softKey: 'blueSoft',
  },
  {
    key: 'stay',
    label: 'Жильё',
    icon: 'bed-outline',
    color: '#1F9D6B',
    softKey: 'greenSoft',
  },
  {
    key: 'activity',
    label: 'Досуг',
    icon: 'sparkles-outline',
    color: '#C9932F',
    softKey: 'amberSoft',
  },
  {
    key: 'other',
    label: 'Другое',
    icon: 'receipt-outline',
    color: '#7C8880',
    softKey: 'surfaceMuted',
  },
];

export const getCategories = (palette: PaletteType): CategoryMeta[] =>
  CATEGORY_BASE.map(({ softKey, ...category }) => ({
    ...category,
    soft: palette[softKey],
  }));

export const getCategory = (key: string | undefined, palette: PaletteType): CategoryMeta => {
  const categories = getCategories(palette);
  return (
    categories.find((category) => category.key === ((key as ExpenseCategory) ?? 'other')) ??
    categories[categories.length - 1]
  );
};
