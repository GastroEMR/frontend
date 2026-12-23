import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { resetPasswordSchema } from './auth-schemas';

/** The message for a password, or undefined when it is accepted. */
const reject = (newPassword: string): string | undefined => {
  const result = resetPasswordSchema.safeParse({ newPassword, confirmPassword: newPassword });
  return result.success
    ? undefined
    : result.error.issues.find((issue) => issue.path[0] === 'newPassword')?.message;
};

describe('resetPasswordSchema', () => {
  it('accepts a password meeting every rule', () => {
    expect(reject('Str0ng!pass')).toBeUndefined();
  });

  it('rejects anything under eight characters', () => {
    expect(reject('Ab!1')).toBe(msg.min('New Password', '8 characters'));
  });

  it.each([
    ['no capital', 'str0ng!pass', 'one capital letter'],
    ['no lowercase', 'STR0NG!PASS', 'one lowercase letter'],
    ['no number', 'Strong!pass', 'one number'],
    ['no symbol', 'Str0ngpass1', 'one symbol'],
  ])('rejects a password with %s', (_label, password, expected) => {
    expect(reject(password)).toContain(expected);
  });

  it('names every missing rule in one message', () => {
    // Otherwise the user fixes one thing and is rejected again for the next.
    const message = reject('passwordd') ?? '';

    expect(message).toContain('one capital letter');
    expect(message).toContain('one number');
    expect(message).toContain('one symbol');
  });

  it('allows a password built around the account, which the server no longer compares', () => {
    expect(reject('Okonkwo!23')).toBeUndefined();
  });

  it('still requires the confirmation to match', () => {
    const result = resetPasswordSchema.safeParse({
      newPassword: 'Str0ng!pass',
      confirmPassword: 'Str0ng!pasz',
    });

    expect(result.success).toBe(false);
    expect(result.success ? [] : result.error.issues.map((issue) => issue.message)).toContain(
      msg.passwordsMismatch,
    );
  });
});
