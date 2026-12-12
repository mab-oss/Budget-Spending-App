export interface AffordabilityInput {
  budgetCents: number;
  spentCents: number;
  amountCents: number;
}

export interface Affordability {
  leftToSpendCents: number;
  leftAfterCents: number;
  overByCents: number;
  withinBudget: boolean;
}

/** Left to spend = budget - spent. Then subtract this purchase. */
export function computeAffordability({
  budgetCents,
  spentCents,
  amountCents,
}: AffordabilityInput): Affordability {
  const leftToSpendCents = budgetCents - spentCents;
  const leftAfterCents = leftToSpendCents - amountCents;
  return {
    leftToSpendCents,
    leftAfterCents,
    overByCents: Math.max(0, -leftAfterCents),
    withinBudget: leftAfterCents >= 0,
  };
}
