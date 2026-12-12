export interface SignupInput {
  fullName: string;
  dateOfBirth: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export type SignupFieldName = keyof SignupInput;
export type SignupFieldErrors = Partial<Record<SignupFieldName, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOB_PATTERN = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

export const PASSWORD_RULES: { label: string; test: (value: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (value) => value.length >= 8 },
  { label: 'At least one letter', test: (value) => /[a-zA-Z]/.test(value) },
  { label: 'At least one number', test: (value) => /\d/.test(value) },
];

export function isPasswordValid(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}

export function validateDateOfBirth(value: string, now: Date = new Date()): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Enter your date of birth.';
  }

  const match = DOB_PATTERN.exec(trimmed);
  if (!match) {
    return 'Use MM/DD/YYYY format.';
  }

  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return 'Enter a valid calendar date.';
  }

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  if (date.getTime() > today.getTime()) {
    return 'Date of birth cannot be in the future.';
  }

  if (year < 1900) {
    return 'Enter a valid date of birth.';
  }

  return null;
}

export function validateFullName(value: string): string | null {
  const fullName = value.trim();
  if (!fullName) {
    return 'Enter your full name.';
  }
  if (fullName.length < 2) {
    return 'Full name looks too short.';
  }
  return null;
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) {
    return 'Enter your email address.';
  }
  if (!EMAIL_PATTERN.test(email)) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function validateSignupForm(
  input: SignupInput,
  now: Date = new Date(),
): SignupFieldErrors {
  const errors: SignupFieldErrors = {};

  const fullNameError = validateFullName(input.fullName);
  if (fullNameError) {
    errors.fullName = fullNameError;
  }

  const dobError = validateDateOfBirth(input.dateOfBirth, now);
  if (dobError) {
    errors.dateOfBirth = dobError;
  }

  const emailError = validateEmail(input.email);
  if (emailError) {
    errors.email = emailError;
  }

  if (!input.password) {
    errors.password = 'Create a password.';
  } else if (!isPasswordValid(input.password)) {
    errors.password = 'Password does not meet all requirements below.';
  }

  if (!input.confirmPassword) {
    errors.confirmPassword = 'Confirm your password.';
  } else if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
