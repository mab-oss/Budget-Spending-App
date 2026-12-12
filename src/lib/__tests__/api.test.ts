import { ApiError, apiRequest } from '@/lib/api';
import { loadSessionToken } from '@/storage/session';

jest.mock('@/storage/session', () => ({
  loadSessionToken: jest.fn(),
}));

const loadToken = loadSessionToken as jest.MockedFunction<typeof loadSessionToken>;
const fetchMock = jest.fn();

function response(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe('apiRequest', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
    loadToken.mockReturnValue(null);
  });

  it('calls the backend and sends the saved token', async () => {
    loadToken.mockReturnValue('abc123');
    fetchMock.mockResolvedValue(response(200, { id: 'u1' }));

    await expect(apiRequest('/me')).resolves.toEqual({ id: 'u1' });
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3000/api/me', {
      method: 'GET',
      headers: { Authorization: 'Bearer abc123' },
      body: undefined,
    });
  });

  it('sends JSON bodies', async () => {
    fetchMock.mockResolvedValue(response(200, { token: 't' }));

    await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'a@example.com', password: 'secret1' },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@example.com', password: 'secret1' }),
      }),
    );
  });

  it('throws the backend error message and status', async () => {
    fetchMock.mockResolvedValue(response(401, { error: 'Sign in first.' }));

    const error = await apiRequest('/me').catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, message: 'Sign in first.' });
  });

  it('reports an unreachable server', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(apiRequest('/auth/login', { method: 'POST', body: {} })).rejects.toThrow(
      'Cannot reach the server.',
    );
  });
});
