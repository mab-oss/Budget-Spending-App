import type { Ionicons } from '@expo/vector-icons';

export interface ClaimableReward {
  id: string;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  costPoints: number;
}

export const CLAIMABLE_REWARDS: ClaimableReward[] = [
  {
    id: 'coffee-perk',
    title: 'Coffee shop perk',
    description: 'A demo coupon for a free coffee at your favorite shop.',
    icon: 'cafe',
    costPoints: 100,
  },
  {
    id: 'fast-food-discount',
    title: 'Fast-food discount',
    description: 'A demo deal for a discount on your next combo meal.',
    icon: 'fast-food',
    costPoints: 250,
  },
  {
    id: 'retail-coupon',
    title: 'Retail coupon',
    description: 'A demo coupon toward your next retail purchase.',
    icon: 'pricetag',
    costPoints: 500,
  },
];

export function findClaimableReward(id: string): ClaimableReward | undefined {
  return CLAIMABLE_REWARDS.find((reward) => reward.id === id);
}
