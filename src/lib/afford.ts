export interface AffordabilityInput {
  budgetCents: number;
  spentCents: number;
  billsDueCents?: number;
  amountCents: number;
}

export interface Affordability {
  leftToSpendCents: number;
  leftAfterCents: number;
  overByCents: number;
  withinBudget: boolean;
}

/** Left to spend = budget - spent - bills due. Then subtract this purchase. */
export function computeAffordability({
  budgetCents,
  spentCents,
  billsDueCents = 0,
  amountCents,
}: AffordabilityInput): Affordability {
  const leftToSpendCents = budgetCents - spentCents - billsDueCents;
  const leftAfterCents = leftToSpendCents - amountCents;
  return {
    leftToSpendCents,
    leftAfterCents,
    overByCents: Math.max(0, -leftAfterCents),
    withinBudget: leftAfterCents >= 0,
  };
}
