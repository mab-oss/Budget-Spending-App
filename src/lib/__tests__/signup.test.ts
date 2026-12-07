import {
  isPasswordValid,
  PASSWORD_RULES,
  validateDateOfBirth,
  validateSignupForm,
  type SignupInput,
} from '@/lib/signup';

const validInput: SignupInput = {
  fullName: 'Alex Rivera',
  dateOfBirth: '04/15/1995',
  email: 'alex@example.com',
  password: 'quest2024',
  confirmPassword: 'quest2024',
};

describe('validateSignupForm', () => {
  const now = new Date('2026-06-15T12:00:00');

  it('accepts a fully valid form', () => {
    expect(validateSignupForm(validInput, now)).toEqual({});
  });

  it('trims whitespace from name and email', () => {
    const errors = validateSignupForm(
      { ...validInput, fullName: '  Alex  ', email: '  alex@example.com  ' },
      now,
    );
    expect(errors).toEqual({});
  });

  it('reports every missing field', () => {
    const errors = validateSignupForm(
      { fullName: '', dateOfBirth: '', email: '', password: '', confirmPassword: '' },
      now,
    );
    expect(errors.fullName).toBeTruthy();
    expect(errors.dateOfBirth).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.password).toBeTruthy();
    expect(errors.confirmPassword).toBeTruthy();
  });

  it('rejects invalid email formats', () => {
    for (const email of ['plain', 'a@b', '@example.com', 'a b@c.com']) {
      const errors = validateSignupForm({ ...validInput, email }, now);
      expect(errors.email).toBe('Enter a valid email address.');
    }
  });

  it('rejects mismatched passwords', () => {
    const errors = validateSignupForm(
      { ...validInput, confirmPassword: 'different1' },
      now,
    );
    expect(errors.confirmPassword).toBe('Passwords do not match.');
  });

  it('rejects passwords that miss requirements', () => {
    const errors = validateSignupForm(
      { ...validInput, password: 'short', confirmPassword: 'short' },
      now,
    );
    expect(errors.password).toBeTruthy();
  });
});

describe('validateDateOfBirth', () => {
  const now = new Date('2026-06-15T12:00:00');

  it('accepts a past date', () => {
    expect(validateDateOfBirth('04/15/1995', now)).toBeNull();
  });

  it('accepts today', () => {
    expect(validateDateOfBirth('06/15/2026', now)).toBeNull();
  });

  it('requires a value', () => {
    expect(validateDateOfBirth('  ', now)).toBe('Enter your date of birth.');
  });

  it('requires MM/DD/YYYY format', () => {
    expect(validateDateOfBirth('1995-04-15', now)).toBe('Use MM/DD/YYYY format.');
    expect(validateDateOfBirth('April 15, 1995', now)).toBe('Use MM/DD/YYYY format.');
  });

  it('rejects impossible calendar dates', () => {
    expect(validateDateOfBirth('02/30/2020', now)).toBe('Enter a valid calendar date.');
    expect(validateDateOfBirth('13/01/2020', now)).toBe('Enter a valid calendar date.');
    expect(validateDateOfBirth('15/04/1995', now)).toBe('Enter a valid calendar date.');
  });

  it('rejects future dates', () => {
    expect(validateDateOfBirth('01/01/2030', now)).toBe(
      'Date of birth cannot be in the future.',
    );
    expect(validateDateOfBirth('06/16/2026', now)).toBe(
      'Date of birth cannot be in the future.',
    );
  });

  it('rejects implausibly old dates', () => {
    expect(validateDateOfBirth('01/01/1800', now)).toBe('Enter a valid date of birth.');
  });
});

describe('PASSWORD_RULES', () => {
  it('has three rules', () => {
    expect(PASSWORD_RULES).toHaveLength(3);
  });

  it('accepts a strong password', () => {
    expect(isPasswordValid('quest2024')).toBe(true);
  });

  it('rejects weak passwords', () => {
    expect(isPasswordValid('demo123')).toBe(false);
    expect(isPasswordValid('abcdefgh')).toBe(false);
    expect(isPasswordValid('12345678')).toBe(false);
  });
});
