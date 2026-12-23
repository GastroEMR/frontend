import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import type { FindingField } from '../../constants/report';
import { buildFindingSchema } from './finding-drawer-schema';

const polyp: FindingField[] = [
  { id: 'count', kind: 'number', label: 'Number of polyps', min: 1 },
  { id: 'size', kind: 'range', label: 'Size (mm)' },
  { id: 'tattooType', kind: 'select', label: 'Tattoo type', options: ['India ink'] },
  { id: 'tattooDose', kind: 'dose', label: 'Tattoo dose', show_if: 'tattooType' },
  { id: 'complication', kind: 'select', label: 'Complication', options: ['Bleeding', 'Other complication'] },
  { id: 'otherComplication', kind: 'text', label: 'Specify complication', show_if: 'complication', show_is: 'Other complication' },
  { id: 'notes', kind: 'textarea', label: 'Description / notes' },
];
const other: FindingField[] = [{ id: 'notes', kind: 'textarea', label: 'Description / notes' }];
const mass: FindingField[] = [{ id: 'hemostasis', kind: 'hemostasis', label: 'Hemostasis' }];
const schema = buildFindingSchema({ finding_fields: { polyp, other, mass } });
// A polyp is sized unless a case says otherwise — size is required.
const messages = (values: Record<string, unknown>, findingType = 'polyp') =>
  schema.safeParse({ segment: 'sigmoid', finding_type: findingType, values: findingType === 'polyp' ? { size: { from: '5' }, ...values } : values })
    .error?.issues.map((i) => i.message) ?? [];

describe('finding schema', () => {
  it('needs a segment and a finding type', () => {
    const result = schema.safeParse({ segment: '', finding_type: '', values: {} });
    expect(result.error!.issues.map((i) => i.message)).toEqual([msg.select('Segment'), msg.select('Finding Type')]);
    expect(messages({ count: '2' })).toEqual([]);
  });

  it('checks numbers, the size range and the other-complication text like the server does', () => {
    expect(messages({ count: '0' })).toEqual([msg.min('Number of polyps', 1)]);
    expect(messages({ count: '1.5' })).toEqual([msg.invalid('Number of polyps')]);
    expect(messages({ size: { from: '8', to: '4' } })).toEqual([msg.min('Size (mm) "to"', 'its "from"')]);
    expect(messages({ complication: 'Other complication' })).toEqual([msg.required('Specify complication')]);
    expect(messages({ complication: 'Other complication', otherComplication: 'Serosal burn' })).toEqual([]);
  });

  it('needs a polyp size; a hemostasis outcome is optional', () => {
    expect(messages({ size: {} })).toEqual([msg.required('Size (mm)')]);
    expect(messages({ size: { to: '6' } })).toEqual([msg.required('Size (mm)')]);
    expect(messages({ hemostasis: { 'Hemostatic clip': {} } }, 'mass')).toEqual([]);
    expect(messages({ hemostasis: { 'Hemostatic clip': { outcome: 'Successful' } } }, 'mass')).toEqual([]);
    expect(messages({ hemostasis: { 'Observation — self-limited': {} } }, 'mass')).toEqual([]);
  });

  it('needs a description on an Other finding only', () => {
    expect(messages({ notes: ' ' }, 'other')).toEqual([msg.required('Description / notes')]);
    expect(messages({ notes: 'Lipoma' }, 'other')).toEqual([]);
    expect(messages({})).toEqual([]);
  });

  it('skips hidden answers', () => {
    expect(messages({ tattooDose: { count: '0' } })).toEqual([]);
    expect(messages({ tattooType: 'India ink', tattooDose: { count: '0' } })).toEqual([msg.min('No. of injections', 1)]);
  });
});
