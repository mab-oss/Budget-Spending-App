import { computeAffordability } from '../afford';

describe('computeAffordability', () => {
  it('fits when the purchase leaves money over', () => {
    expect(
      computeAffordability({
        budgetCents: 10000,
        spentCents: 2000,
        amountCents: 3000,
      }),
    ).toEqual({
      leftToSpendCents: 8000,
      leftAfterCents: 5000,
      overByCents: 0,
      withinBudget: true,
    });
  });

  it('fits exactly when the purchase uses the last cent', () => {
    expect(
      computeAffordability({
        budgetCents: 5000,
        spentCents: 2000,
        amountCents: 3000,
      }),
    ).toEqual({
      leftToSpendCents: 3000,
      leftAfterCents: 0,
      overByCents: 0,
      withinBudget: true,
    });
  });

  it('does not fit when the purchase goes over', () => {
    expect(
      computeAffordability({
        budgetCents: 5000,
        spentCents: 2000,
        amountCents: 3500,
      }),
    ).toEqual({
      leftToSpendCents: 3000,
      leftAfterCents: -500,
      overByCents: 500,
      withinBudget: false,
    });
  });
});
