/**
 * The avatar choices, in the same order as the backend
 * (AVATAR_ICONS and AVATAR_COLORS in backend/src/app.js).
 */
export const AVATAR_ICONS = [
  'person',
  'happy',
  'rocket',
  'paw',
  'leaf',
  'planet',
  'game-controller',
  'musical-notes',
  'basketball',
  'heart',
  'star',
  'cafe',
] as const;

export const AVATAR_COLORS = [
  '#208AEF',
  '#16A34A',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
] as const;

export type AvatarIcon = (typeof AVATAR_ICONS)[number];
export type AvatarColor = (typeof AVATAR_COLORS)[number];
