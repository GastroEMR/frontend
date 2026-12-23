import dayjs from './dayjs';
import { describe, expect, it } from 'vitest';
import {
  msg, optionalDate, optionalDob, optionalEmail, optionalPhone, optionalSsn, optionalTime,
  optionalZip, requiredDob, requiredPhone,
} from './field-schemas';

const messages = (schema: { safeParse: (v: unknown) => { error?: { issues: { message: string }[] } } }, value: string) =>
  schema.safeParse(value).error?.issues.map((issue) => issue.message) ?? [];

describe('msg', () => {
  it('picks the article from the label', () => {
    expect(msg.select('Appointment Type')).toBe('Select an Appointment Type.');
    expect(msg.select('Unit')).toBe('Select a Unit.');
    expect(msg.select('Update Type')).toBe('Select an Update Type.');
    expect(msg.select('Provider')).toBe('Select a Provider.');
  });
});

describe('phone', () => {
  it('accepts ten digits, masked or bare', () => {
    expect(optionalPhone().safeParse('7015551234').success).toBe(true);
    expect(optionalPhone().safeParse('(701) 555-1234').success).toBe(true);
  });

  it('rejects fewer than ten digits with the label', () => {
    expect(messages(optionalPhone('Home Phone'), '70155512')).toEqual([msg.invalid('Home Phone')]);
  });

  it('blank passes optional, and fails required with only the required message', () => {
    expect(optionalPhone().safeParse('').success).toBe(true);
    expect(messages(requiredPhone('Mobile Phone'), '  ')).toEqual([msg.required('Mobile Phone')]);
  });
});

describe('zip', () => {
  it('accepts 5 digits or ZIP+4, rejects a partial', () => {
    expect(optionalZip().safeParse('58102').success).toBe(true);
    expect(optionalZip().safeParse('58102-1234').success).toBe(true);
    expect(optionalZip().safeParse('5810').success).toBe(false);
  });
});

describe('email and ssn', () => {
  it('checks shape only when present', () => {
    expect(optionalEmail().safeParse('a@b.co').success).toBe(true);
    expect(optionalEmail().safeParse('not-an-email').success).toBe(false);
    expect(optionalSsn().safeParse('123456789').success).toBe(true);
    expect(optionalSsn().safeParse('1234').success).toBe(false);
  });
});

describe('date, dob, time', () => {
  it('takes only a real ISO date', () => {
    expect(optionalDate().safeParse('2026-02-28').success).toBe(true);
    expect(optionalDate().safeParse('2026-02-30').success).toBe(false);
    expect(optionalDate().safeParse('Invalid Date').success).toBe(false);
  });

  it('refuses a date of birth after today', () => {
    const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD');
    expect(messages(optionalDob(), tomorrow)).toEqual([msg.notFuture('Date of Birth')]);
    expect(requiredDob().safeParse(dayjs().format('YYYY-MM-DD')).success).toBe(true);
  });

  it('takes HH:mm only', () => {
    expect(optionalTime().safeParse('09:30').success).toBe(true);
    expect(optionalTime().safeParse('25:00').success).toBe(false);
  });
});
