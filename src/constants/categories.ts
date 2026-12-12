import type { Ionicons } from '@expo/vector-icons';

import type { SpendingCategory } from '@/types';

export interface CategoryDefinition {
  id: SpendingCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}

export const SPENDING_CATEGORIES: CategoryDefinition[] = [
  { id: 'rent', label: 'Rent or mortgage', icon: 'home', color: '#6366F1' },
  { id: 'groceries', label: 'Groceries', icon: 'cart', color: '#16A34A' },
  { id: 'restaurants', label: 'Restaurants & takeout', icon: 'restaurant', color: '#F97316' },
  { id: 'transportation', label: 'Transportation', icon: 'car', color: '#0EA5E9' },
  { id: 'utilities', label: 'Utilities', icon: 'flash', color: '#EAB308' },
  { id: 'subscriptions', label: 'Subscriptions', icon: 'repeat', color: '#8B5CF6' },
  { id: 'shopping', label: 'Shopping', icon: 'bag-handle', color: '#EC4899' },
  { id: 'entertainment', label: 'Entertainment', icon: 'game-controller', color: '#14B8A6' },
  { id: 'health', label: 'Health', icon: 'fitness', color: '#84CC16' },
  { id: 'other', label: 'Other expenses', icon: 'ellipsis-horizontal', color: '#64748B' },
];
