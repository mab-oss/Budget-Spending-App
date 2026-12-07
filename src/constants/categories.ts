import type { Ionicons } from '@expo/vector-icons';

import type { SpendingCategory } from '@/types';

export interface CategoryDefinition {
  id: SpendingCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export const SPENDING_CATEGORIES: CategoryDefinition[] = [
  { id: 'rent', label: 'Rent or mortgage', icon: 'home' },
  { id: 'groceries', label: 'Groceries', icon: 'cart' },
  { id: 'restaurants', label: 'Restaurants & takeout', icon: 'restaurant' },
  { id: 'transportation', label: 'Transportation', icon: 'car' },
  { id: 'utilities', label: 'Utilities', icon: 'flash' },
  { id: 'subscriptions', label: 'Subscriptions', icon: 'repeat' },
  { id: 'shopping', label: 'Shopping', icon: 'bag-handle' },
  { id: 'entertainment', label: 'Entertainment', icon: 'game-controller' },
  { id: 'health', label: 'Health', icon: 'fitness' },
  { id: 'other', label: 'Other expenses', icon: 'ellipsis-horizontal' },
];
