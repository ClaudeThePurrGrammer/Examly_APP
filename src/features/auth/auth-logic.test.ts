import {
  existingAccountNotice,
  isValidEmail,
  isValidPassword,
  loginFailureNotice,
  newPasswordIssue,
} from '@/features/auth/auth-logic';

describe('isValidEmail', () => {
  it('accepts an ordinary address, ignoring surrounding spaces', () => {
    expect(isValidEmail(' nome@studenti.uniba.it ')).toBe(true);
  });
  it('rejects a missing domain, a missing @ and spaces inside', () => {
    expect(isValidEmail('nome@')).toBe(false);
    expect(isValidEmail('nome.uniba.it')).toBe(false);
    expect(isValidEmail('no me@uniba.it')).toBe(false);
  });
});

describe('isValidPassword', () => {
  it('needs at least 8 characters', () => {
    expect(isValidPassword('1234567')).toBe(false);
    expect(isValidPassword('12345678')).toBe(true);
  });
});

describe('newPasswordIssue', () => {
  it('asks for 8 characters first', () => {
    expect(newPasswordIssue('1234567', '1234567')).toBe('Almeno 8 caratteri.');
  });
  it('asks for the two to match', () => {
    expect(newPasswordIssue('12345678', '12345679')).toBe('Le due password non coincidono.');
  });
  it('accepts a long enough, confirmed password', () => {
    expect(newPasswordIssue('12345678', '12345678')).toBeNull();
  });
});

describe('login and sign-up notices', () => {
  it('sends an unknown e-mail to sign-up', () => {
    const notice = loginFailureNotice([], 'generico');
    expect(notice.action?.to).toBe('signup');
  });

  it('says the password is wrong when the e-mail has a password account', () => {
    expect(loginFailureNotice(['email'], 'generico').text).toMatch(/password/i);
  });

  it('points a Google-only account to the Google button', () => {
    expect(loginFailureNotice(['google'], 'generico').text).toMatch(/Google/);
  });

  it('falls back to the generic text when nothing is known', () => {
    expect(loginFailureNotice(null, 'generico')).toEqual({ text: 'generico' });
  });

  it('sends an existing e-mail from sign-up to login', () => {
    expect(existingAccountNotice(['email']).action?.to).toBe('login');
    expect(existingAccountNotice(['google']).text).toMatch(/Google/);
  });
});
