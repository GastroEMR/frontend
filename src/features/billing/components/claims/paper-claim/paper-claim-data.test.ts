import { describe, expect, it } from 'vitest';
import { addressLine, CMS1500_LINES_PER_PAGE, fitFieldFont, MIN_FIELD_PT, pageLines, paperFormFor, ub04Values, type Ub04Boxes } from './paper-claim-data';

describe('pageLines', () => {
  it('pads a short claim to six rows on one page', () => {
    expect(pageLines(['a', 'b'])).toEqual([['a', 'b', null, null, null, null]]);
  });

  it('prints a claim with no lines as one blank page', () => {
    expect(pageLines([])).toEqual([Array(CMS1500_LINES_PER_PAGE).fill(null)]);
  });

  it('fills a page exactly without a blank page after it', () => {
    expect(pageLines([1, 2, 3, 4, 5, 6])).toEqual([[1, 2, 3, 4, 5, 6]]);
  });

  it('splits past six lines, the last page padded', () => {
    const pages = pageLines([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(pages).toEqual([
      [1, 2, 3, 4, 5, 6],
      [7, 8, 9, 10, 11, 12],
      [13, null, null, null, null, null],
    ]);
  });

  it('takes another form size', () => {
    expect(pageLines([1, 2, 3], 2)).toEqual([[1, 2], [3, null]]);
  });
});

describe('paperFormFor', () => {
  it('prints the facility claim on a UB-04 and the rest on a CMS-1500', () => {
    expect(paperFormFor('facility')).toBe('ub04');
    expect(paperFormFor('professional')).toBe('cms1500');
  });
});

describe('addressLine', () => {
  it('joins the parts and drops the blanks', () => {
    expect(addressLine({ street: '919 Fairbanks Ave', city: 'Fargo', state: 'ND', zip: '58103' })).toBe('919 Fairbanks Ave, Fargo ND 58103');
    expect(addressLine({ street: '', city: 'Fargo', state: '', zip: '' })).toBe('Fargo');
    expect(addressLine(undefined)).toBe('');
  });
});

describe('ub04Values', () => {
  const boxes = {
    '1': { name: 'Dakota ASC', street: '919 Fairbanks Ave', city: 'Fargo', state: 'ND', zip: '58103', phone: '7015550100' },
    '4': '0831', '47_total': '900.00', '54': '40.00', '55': '860.00', '67A': ['K21.9', 'R10.13'],
    '76': { last: 'SMITH', first: 'ANN', npi: '1234567893' }, '78': {},
  } as unknown as Ub04Boxes;

  it('prints the accident state in FL29 and the occurrence codes across FL31a–34a', () => {
    const values = ub04Values({ ...boxes, '29': 'NY', '31-34': [{ code: '01', date: '061026' }, { code: '04', date: '061026' }] }, 1, 1);
    expect([values['29'], values['31a_code'], values['31a_date'], values['32a_code'], values['32a_date']])
      .toEqual(['NY', '01', '061026', '04', '061026']);
    expect(values['33a_code']).toBeUndefined();
    expect(ub04Values(boxes, 1, 1)['29']).toBeUndefined();
  });

  it('splits the billing provider over box 1 and the providers into NPI / last / first', () => {
    const values = ub04Values(boxes, 1, 1);
    expect([values['1_1'], values['1_3'], values['1_4']]).toEqual(['Dakota ASC', 'Fargo, ND 58103', '(701) 555-0100']);
    expect([values['76_npi'], values['76_last'], values['76_first']]).toEqual(['1234567893', 'SMITH', 'ANN']);
    expect([values['67A'], values['67B']]).toEqual(['K21.9', 'R10.13']);
    expect(values).not.toHaveProperty('78_npi');
  });

  it('puts the total and payments on the last sheet only', () => {
    expect(ub04Values(boxes, 1, 2)).not.toHaveProperty('total');
    expect(ub04Values(boxes, 2, 2)).toMatchObject({ total: '900.00', '54': '40.00', '55': '860.00', page: '2', of: '2' });
  });

  it('prints the other insurance on line B (KAN-2582), its amount due on the last sheet only', () => {
    const withB = { ...boxes, B: { '50': 'Aetna', '51': '60054', '55': '860.00', '60': 'M120', '62': 'G120' } };
    expect(ub04Values(withB, 2, 2)).toMatchObject({ '50_B': 'Aetna', '51_B': '60054', '55_B': '860.00', '60_B': 'M120', '62_B': 'G120' });
    expect(ub04Values(withB, 1, 2)).not.toHaveProperty('55_B');
  });

  it('prints the FL78 qualifier with the other provider (KAN-2583)', () => {
    const withRef = { ...boxes, '78': { qualifier: 'DN', last: 'BRENNAN', first: 'LEONARD', npi: '6456549844' } };
    expect(ub04Values(withRef, 1, 1)).toMatchObject({ '78_qual': 'DN', '78_npi': '6456549844', '78_last': 'BRENNAN' });
    expect(ub04Values(boxes, 1, 1)).not.toHaveProperty('78_qual');
  });
});

describe('fitFieldFont', () => {
  // Box 32's street line: 0.31294 of a 612 pt page.
  const BOX32_PT = 0.31294 * 612;

  it('keeps a short value at the form size', () => {
    expect(fitFieldFont('49 CLARENDON STREET', BOX32_PT, 10)).toEqual({ pt: 10, wrap: false });
  });

  it('shrinks a long address so every character fits the box', () => {
    const text = '266 NORTH FIRST LANE FACILIS FUGIT SUNT';
    const { pt, wrap } = fitFieldFont(text, BOX32_PT, 10);
    expect(wrap).toBe(false);
    expect(pt).toBeLessThan(10);
    expect(text.length * pt * 0.6).toBeLessThanOrEqual(BOX32_PT);
  });

  it('prints the whole street in Box 5 and Box 7, the narrower field included (KAN-2578)', () => {
    const text = '43 SECOND COURT NON IPSAM QUIA TEMPO';
    // Box 5 (pt_street) and Box 7 (ins_street) widths from cms1500-fields.json.
    for (const width of [0.32413 * 612, 0.3415 * 612]) {
      const { pt, wrap } = fitFieldFont(text, width, 10);
      expect(wrap).toBe(false);
      expect(text.length * pt * 0.6).toBeLessThanOrEqual(width);
    }
  });

  it('wraps instead of going below the legible minimum', () => {
    expect(fitFieldFont('X'.repeat(80), BOX32_PT, 10)).toEqual({ pt: MIN_FIELD_PT, wrap: true });
  });
});
