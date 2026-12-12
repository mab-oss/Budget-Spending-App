import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { DEMO_USERS, findDemoUserByCredentials, findDemoUserById } from '@/constants/demo-users';
import { ApiError, apiRequest } from '@/lib/api';
import { ensureDemoData } from '@/storage/seed';
import {
  clearSession,
  loadSession,
  loadSessionToken,
  saveSession,
  saveSessionToken,
} from '@/storage/session';
import type { AppUser, DemoUser } from '@/types';

interface LoginResult {
  ok: boolean;
  error?: string;
}

export interface SignupInput {
  fullName: string;
  email: string;
  password: string;
}

/** What the backend sends back for a user. */
interface ApiUser {
  id: string;
  fullName: string;
  email: string;
}

interface AuthResponse {
  token: string;
  user: ApiUser;
}

interface AuthContextValue {
  ready: boolean;
  currentUser: AppUser | null;
  demoUsers: DemoUser[];
  login: (email: string, password: string) => Promise<LoginResult>;
  loginAs: (userId: string) => LoginResult;
  signup: (input: SignupInput) => Promise<LoginResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const USER_COLORS = ['#208AEF', '#16A34A', '#D97706', '#7C3AED', '#DB2777', '#0891B2'];

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function colorFor(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return USER_COLORS[hash % USER_COLORS.length];
}

/** Backend accounts get the same fields the screens use for demo users. */
function toAppUser(user: ApiUser): AppUser {
  return {
    id: user.id,
    name: user.fullName,
    email: user.email,
    initials: initialsFor(user.fullName),
    color: colorFor(user.id),
    persona: 'BudgetQuest member',
    periodType: 'daily',
    budgetCents: 0,
  };
}

function messageFor(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Something went wrong.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [ready, setReady] = useState(false);

  // Restore the session on page load. A saved token is checked with GET /me.
  useEffect(() => {
    let cancelled = false;

    async function restore() {
      const session = loadSession();
      try {
        if (session.token) {
          try {
            const user = await apiRequest<ApiUser>('/me');
            if (!cancelled) {
              setCurrentUser(toAppUser(user));
            }
          } catch (error) {
            // Only throw the token away when the backend says it is invalid.
            if (error instanceof ApiError && error.status === 401) {
              clearSession();
            }
          }
        } else if (session.userId) {
          const user = findDemoUserById(session.userId);
          if (user) {
            ensureDemoData(user);
            if (!cancelled) {
              setCurrentUser(user);
            }
          } else {
            clearSession();
          }
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    }

    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

  const loginAs = useCallback((userId: string): LoginResult => {
    const user = findDemoUserById(userId);
    if (!user) {
      return { ok: false, error: 'That demo account was not found.' };
    }
    ensureDemoData(user);
    saveSession(user.id);
    setCurrentUser(user);
    return { ok: true };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      // Demo accounts still work, both from the buttons and by typing them in.
      const demo = findDemoUserByCredentials(email, password);
      if (demo) {
        return loginAs(demo.id);
      }
      try {
        const data = await apiRequest<AuthResponse>('/auth/login', {
          method: 'POST',
          body: { email: email.trim(), password },
        });
        saveSessionToken(data.token);
        setCurrentUser(toAppUser(data.user));
        return { ok: true };
      } catch (error) {
        return { ok: false, error: messageFor(error) };
      }
    },
    [loginAs],
  );

  const signup = useCallback(async (input: SignupInput): Promise<LoginResult> => {
    try {
      const data = await apiRequest<AuthResponse>('/auth/signup', {
        method: 'POST',
        body: {
          fullName: input.fullName.trim(),
          email: input.email.trim(),
          password: input.password,
        },
      });
      saveSessionToken(data.token);
      setCurrentUser(toAppUser(data.user));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: messageFor(error) };
    }
  }, []);

  const logout = useCallback(async () => {
    if (loadSessionToken()) {
      try {
        await apiRequest('/auth/logout', { method: 'POST' });
      } catch {
        // Sign out on this device even if the backend cannot be reached.
      }
    }
    clearSession();
    setCurrentUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      currentUser,
      demoUsers: DEMO_USERS,
      login,
      loginAs,
      signup,
      logout,
    }),
    [ready, currentUser, login, loginAs, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
