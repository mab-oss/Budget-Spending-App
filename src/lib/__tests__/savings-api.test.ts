import { apiRequest } from '../api';
import {
  addToSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
  fetchSavings,
} from '../savings-api';

jest.mock('../api', () => ({ apiRequest: jest.fn() }));

const request = jest.mocked(apiRequest);

describe('savings API', () => {
  beforeEach(() => {
    request.mockReset();
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 8, 12));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('loads goals with today', async () => {
    request.mockResolvedValue([]);

    await expect(fetchSavings()).resolves.toEqual([]);
    expect(request).toHaveBeenCalledWith('/savings?today=2026-12-08');
  });

  it('creates a goal with today', async () => {
    const input = { title: 'Trip', targetCents: 50000, targetDate: '2027-06-01' };
    request.mockResolvedValue({ id: 'g1' });

    await createSavingsGoal(input);
    expect(request).toHaveBeenCalledWith('/savings?today=2026-12-08', {
      method: 'POST',
      body: input,
    });
  });

  it('adds money, using a negative amount to take out', async () => {
    request.mockResolvedValue({ id: 'g1' });

    await addToSavingsGoal('g1', 2500);
    await addToSavingsGoal('g1', -1000);

    expect(request).toHaveBeenNthCalledWith(1, '/savings/g1/add?today=2026-12-08', {
      method: 'POST',
      body: { amountCents: 2500 },
    });
    expect(request).toHaveBeenNthCalledWith(2, '/savings/g1/add?today=2026-12-08', {
      method: 'POST',
      body: { amountCents: -1000 },
    });
  });

  it('deletes a goal with today', async () => {
    request.mockResolvedValue({ ok: true });

    await deleteSavingsGoal('g1');
    expect(request).toHaveBeenCalledWith('/savings/g1?today=2026-12-08', {
      method: 'DELETE',
    });
  });
});
