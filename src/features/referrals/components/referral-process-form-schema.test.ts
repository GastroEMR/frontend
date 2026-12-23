import dayjs from '../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import { OCR_EXTRACTS } from '../data/referrals-mock-data';
import { msg } from '../../../lib/field-schemas';
import { buildProcessDefaults, matchPayer, processFormSchema, resolvePayer } from './referral-process-form-schema';

const payer = (uuid: string, name: string, payer_id = '', payer_type = 'Commercial') => ({ uuid, name, payer_id, payer_type });

describe('process form schema', () => {
  it('prefills every extracted field and mirrors preferred name', () => {
    const defaults = buildProcessDefaults(OCR_EXTRACTS.ri1);
    expect(defaults.firstName).toBe('Henna');
    expect(defaults.preferredName).toBe('Henna');
    expect(defaults.memberId).toBe('NPH-4471-8820');
    // What a registration-style fax also gives is kept, not replaced by the reference defaults.
    const full = buildProcessDefaults({ match: 'none', documents: [], fields: {
      firstName: { value: 'Michael', confidence: 0.9 }, prefix: { value: 'Mr.', confidence: 0.9 },
      preferredName: { value: 'Mike', confidence: 0.9 }, address2: { value: 'Suite 204', confidence: 0.9 },
      country: { value: 'United States', confidence: 0.9 },
    } });
    expect(full).toMatchObject({ prefix: 'Mr.', preferredName: 'Mike', address2: 'Suite 204', country: 'United States' });
    // A referral with no extract still yields a complete, empty form.
    expect(buildProcessDefaults(undefined).firstName).toBe('');
  });

  it('maps what the fax wrote onto the dropdown options', () => {
    const extract = {
      match: 'none' as const,
      documents: [],
      fields: {
        gender: { value: 'F', confidence: 0.9 },
        state: { value: 'ND', confidence: 0.9 },
        insurer: { value: 'blue shield', confidence: 0.85 },
      },
    };
    const defaults = buildProcessDefaults(extract, [payer('p1', 'Aetna'), payer('p2', 'Blue Shield of California')]);
    expect(defaults.gender).toBe('Female');
    expect(defaults.state).toBe('North Dakota');
    expect(defaults.country).toBe('United States');
    expect(defaults).toMatchObject({ insurer: 'p2', insurerName: 'Blue Shield of California' });
    // Not in the payer master: "Other", the fax's wording as its name, the Payer ID left to add.
    expect(buildProcessDefaults(extract, [payer('p1', 'Aetna')])).toMatchObject({ insurer: 'other', otherPayerName: 'blue shield', otherPayerId: '' });
  });

  it('requires what a patient chart needs', () => {
    const filled = buildProcessDefaults(OCR_EXTRACTS.ri1, [payer('np', 'Northern Plains Health Plan')]);
    expect(processFormSchema.safeParse(filled).success).toBe(true);

    const empty = buildProcessDefaults(undefined);
    const result = processFormSchema.safeParse(empty);
    expect(result.success).toBe(false);
    const failing = result.success
      ? []
      : [...new Set(result.error.issues.map((issue) => issue.path[0]))].sort();
    // What a chart needs — the email only once the DOB says adult.
    expect(failing).toEqual(['address1', 'city', 'dob', 'firstName', 'gender', 'lastName', 'phone', 'state', 'zip']);

    const adultWithoutEmail = processFormSchema.safeParse({ ...filled, email: '' });
    expect(adultWithoutEmail.success).toBe(false);
    expect(adultWithoutEmail.error?.issues.map((issue) => issue.path[0])).toEqual(['email']);
    // A minor: their own email is optional, a guarantor with an email is not.
    const child = { ...filled, email: '', dob: dayjs().subtract(10, 'year').format('YYYY-MM-DD') };
    const noGuarantor = processFormSchema.safeParse(child);
    expect(noGuarantor.error?.issues.map((issue) => issue.path[0]).sort()).toEqual([
      'guarantorEmail', 'guarantorFirst', 'guarantorLast', 'guarantorPhone', 'guarantorRelationship',
    ]);
    const guarantor = {
      guarantorRelationship: 'Parent', guarantorFirst: 'Mary', guarantorLast: 'West',
      guarantorPhone: '555-010-7788', guarantorEmail: 'mary@example.com',
    };
    expect(processFormSchema.safeParse({ ...child, ...guarantor }).success).toBe(true);
    // Not the patient's address: then the guarantor's own is required.
    const elsewhere = processFormSchema.safeParse({ ...child, ...guarantor, guarantorSameAddress: false });
    expect(elsewhere.error?.issues.map((issue) => issue.path[0]).sort()).toEqual([
      'guarantorAddress1', 'guarantorCity', 'guarantorState', 'guarantorZip',
    ]);
  });
});

describe('the insurance carrier', () => {
  const payers = ['Aetna', 'Humana Medicare Advantage', 'Blue Shield of California'];

  it('is the payer the fax names, through OCR misreads and other wording', () => {
    expect(matchPayer('Humana Mecicare Advantage', payers)).toBe('Humana Medicare Advantage');
    expect(matchPayer('HUMANA  MEDICARE-ADVANTAGE', payers)).toBe('Humana Medicare Advantage');
    expect(matchPayer('blue shield', payers)).toBe('Blue Shield of California');
  });

  it('is left to pick when no payer is close', () => {
    expect(matchPayer('Cigna Health', payers)).toBe('');
    expect(matchPayer('', payers)).toBe('');
    const extract = { match: 'none' as const, documents: [], fields: { insurer: { value: 'Cigna Health', confidence: 0.85 } } };
    expect(buildProcessDefaults(extract, payers.map((name) => payer(name, name)))).toMatchObject({ insurer: 'other', otherPayerName: 'Cigna Health' });
  });
});

describe('an "Other" carrier', () => {
  it('needs its Payer ID and Name, as on Add Patient', () => {
    const values = { ...buildProcessDefaults(OCR_EXTRACTS.ri1, [payer('np', 'Northern Plains Health Plan')]), insurer: 'other', otherPayerName: 'Cigna Health' };
    const result = processFormSchema.safeParse(values);
    const paths = result.success ? [] : result.error.issues.map((issue) => issue.path[0]);
    expect(paths).toContain('otherPayerId');
    expect(paths).not.toContain('otherPayerName');
  });
});


describe('the fax\'s Payer ID', () => {
  const master = [payer('aet', 'Aetna', '60054'), payer('cig', 'Cigna', '62308')];

  it('picks the payer even when the fax names it differently', () => {
    expect(resolvePayer('Aetna Better Health', '60054', master)).toEqual({
      carrier: { insurer: 'aet', insurerName: 'Aetna', insurerPayerId: '60054', payerType: 'Commercial', otherPayerId: '', otherPayerName: '' }, match: 'payerId',
    });
  });

  it('falls back to the name, then to Other with what the fax printed', () => {
    expect(resolvePayer('Cigna', '99999', master).match).toBe('name');
    expect(resolvePayer('Acme Health', '99999', master)).toEqual({
      carrier: { insurer: 'other', insurerName: '', insurerPayerId: '', payerType: '', otherPayerId: '99999', otherPayerName: 'Acme Health' }, match: 'none',
    });
    expect(resolvePayer('', '', master).carrier.insurer).toBe('');
  });
});

describe('the coverage', () => {
  const filled = buildProcessDefaults(OCR_EXTRACTS.ri1, [payer('np', 'Northern Plains Health Plan')]);
  const issues = (values: object) => {
    const result = processFormSchema.safeParse({ ...filled, ...values });
    return result.success ? [] : result.error.issues.map((issue) => [issue.path[0], issue.message]);
  };

  it('is optional: no insurance at all is self-pay', () => {
    expect(issues({ insurer: '', memberId: '', groupNumber: '' })).toEqual([]);
  });

  it('needs what Add Insurance needs once there is any', () => {
    expect(issues({ insurer: '', memberId: 'X1' })).toEqual([['insurer', msg.select('Insurance Name')]]);
    expect(issues({ memberId: '' })).toEqual([['memberId', msg.required('Member ID')]]);
    expect(issues({ relationshipToInsured: 'Child' })).toEqual([
      ['subscriberFirst', msg.required('Subscriber First Name')],
      ['subscriberLast', msg.required('Subscriber Last Name')],
    ]);
    const subscriber = { relationshipToInsured: 'Spouse', subscriberFirst: 'Ravi', subscriberLast: 'West' };
    expect(issues({ ...subscriber, subscriberSameAddress: false }).map(([path]) => path)).toEqual([
      'subscriberAddress1', 'subscriberCity', 'subscriberState', 'subscriberZip',
    ]);
    expect(issues({ effectiveStart: '2026-06-01', effectiveEnd: '2026-01-01' })).toEqual([
      ['effectiveEnd', msg.after('Effective End Date', 'Effective Start Date')],
    ]);
  });
});

describe('Skip & add note', () => {
  const adult = () => ({ ...buildProcessDefaults(OCR_EXTRACTS.ri1), dob: '1980-01-01', phone: '', email: '' });
  const paths = (values: ReturnType<typeof adult>) => {
    const result = processFormSchema.safeParse(values);
    return result.success ? [] : result.error.issues.map((i) => String(i.path[0]));
  };

  it('needs Mobile Phone and an adult\'s Email unless a note says why', () => {
    expect(paths(adult())).toEqual(expect.arrayContaining(['phone', 'email']));
    const noted = paths({ ...adult(), mobileNote: 'Landline only', emailNote: 'No email' });
    expect(noted).not.toContain('phone');
    expect(noted).not.toContain('email');
    expect(processFormSchema.safeParse(adult()).error?.issues.find((i) => i.path[0] === 'phone')?.message).toBe(msg.required('Mobile Phone'));
  });
});
