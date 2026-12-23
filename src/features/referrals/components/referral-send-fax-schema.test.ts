import { describe, expect, it } from 'vitest';
import type { FileItem } from '../../../components/common/custom-fileupload/custom-fileupload';
import { msg } from '../../../lib/field-schemas';
import { SEND_FAX_DEFAULTS, sendFaxSchema } from './referral-send-fax-schema';

const file = { id: '1', name: 'letter.pdf', size: 10, type: 'application/pdf', file: new File(['x'], 'letter.pdf') } as FileItem;

describe('send fax schema', () => {
  it('needs a valid number and at least one file', () => {
    const blank = sendFaxSchema.safeParse(SEND_FAX_DEFAULTS);
    expect(blank.error?.issues.map((issue) => issue.message).sort()).toEqual(
      [msg.required('Fax Number'), msg.select('File')].sort(),
    );
    const ready = { ...SEND_FAX_DEFAULTS, numbers: [{ value: '(212) 555-0100' }], files: [file] };
    expect(sendFaxSchema.safeParse(ready).success).toBe(true);
  });

  it('checks every broadcast number', () => {
    const broadcast = {
      ...SEND_FAX_DEFAULTS,
      faxType: 'BROADCAST' as const,
      numbers: [{ value: '(212) 555-0100' }, { value: '555' }],
      files: [file],
    };
    expect(sendFaxSchema.safeParse(broadcast).error?.issues[0].message).toBe(msg.invalid('Fax Number'));
  });
});
