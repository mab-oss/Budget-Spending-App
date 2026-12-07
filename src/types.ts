export type PeriodType = 'daily' | 'weekly';

export type CheckinStatus = 'win' | 'lose';

export type SeedStatus = 'win' | 'lose' | 'missed';

export interface Settings {
  periodType: PeriodType;
  budgetCents: number;
  currency: string;
  weekStartDay: number;
  trackingStart: string;
  onboardingComplete: boolean;
}

export interface Checkin {
  id: string;
  periodStart: string;
  periodEnd: string;
  periodType: PeriodType;
  budgetCents: number;
  spentCents: number;
  status: CheckinStatus;
  createdAt: string;
}

export interface UnlockedReward {
  id: string;
  unlockedAt: string;
}

export type SpendingCategory =
  | 'rent'
  | 'groceries'
  | 'restaurants'
  | 'transportation'
  | 'utilities'
  | 'subscriptions'
  | 'shopping'
  | 'entertainment'
  | 'health'
  | 'other';

export type CategoryAmounts = Partial<Record<SpendingCategory, number>>;

export interface SpendingEntry {
  id: string;
  dateKey: string;
  amounts: CategoryAmounts;
  totalCents: number;
  createdAt: string;
  updatedAt: string;
}

export interface SpinAward {
  epochStart: string;
  streakLength: number;
  awardedAt: string;
}

export interface SpinResult {
  id: string;
  prizePoints: number;
  spunAt: string;
}

export interface RewardClaim {
  id: string;
  rewardId: string;
  title: string;
  costPoints: number;
  claimedAt: string;
}

export interface QuestProgress {
  points: number;
  spinsAvailable: number;
  spinAwards: SpinAward[];
  spinResults: SpinResult[];
  claims: RewardClaim[];
}

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  password: string;
  initials: string;
  color: string;
  persona: string;
  periodType: PeriodType;
  budgetCents: number;
  seedStatuses: SeedStatus[] | null;
}
