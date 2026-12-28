import { describe, expect, it } from 'vitest';
import { emptyFields } from './merge-fields';

describe('emptyFields', () => {
  it('finds a field name left in a message', () => {
    expect(emptyFields('Hello [First name], your visit is on {{visit_date}} at [Address]. [First name], see you.')).toEqual(['[First name]', '{{visit_date}}', '[Address]']);
  });

  it('finds nothing in a filled message', () => {
    expect(emptyFields('Hello Maya, your visit is on 01-05-2027 at 9:30 AM. Reply STOP to opt out.')).toEqual([]);
    expect(emptyFields('Call (555) 555-0100 [8 to 5].')).toEqual([]);
  });
});
