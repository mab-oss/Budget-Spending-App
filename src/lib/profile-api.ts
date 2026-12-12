import { apiRequest } from './api';

/** The user fields the backend sends back, including the saved profile. */
export interface ProfileUser {
  id: string;
  fullName: string;
  email: string;
  avatarIcon: string | null;
  avatarColor: string | null;
  theme: string;
}

export interface ProfileInput {
  avatarIcon: string | null;
  avatarColor: string | null;
  theme: string;
}

/** Saves the avatar and theme. null avatar values mean the default. */
export async function saveProfile(input: ProfileInput): Promise<ProfileUser> {
  return apiRequest<ProfileUser>('/profile', { method: 'PUT', body: input });
}

export interface AccountInput {
  fullName: string;
  email: string;
}

export interface PasswordInput {
  currentPassword: string;
  newPassword: string;
}

/** Changes the name and email, and returns the updated user. */
export async function updateAccount(input: AccountInput): Promise<ProfileUser> {
  return apiRequest<ProfileUser>('/account', { method: 'PUT', body: input });
}

/** Changes the password. Other devices are signed out; this one stays in. */
export async function changePassword(input: PasswordInput): Promise<void> {
  await apiRequest<{ ok: boolean }>('/account/password', {
    method: 'PUT',
    body: input,
  });
}
