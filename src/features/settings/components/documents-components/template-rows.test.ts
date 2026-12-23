import { describe, expect, it } from 'vitest';
import type { TemplateField } from '../../types';
import { msg } from '../../../../lib/field-schemas';
import { choiceStyleOf, choiceStylesFor, expand, flatten, insertAt, move, needsOptions, place, putOption, remove, rowErrors, takesOwnOptions } from './template-rows';

const field = (key: string, inputKind: TemplateField['inputKind'] = 'narrative'): TemplateField => ({
  key,
  label: key,
  group: 'clinical',
  once: false,
  inputKind,
  valueType: 'text',
  hasValue: false,
  options: [],
  columns: [],
});

const fields = new Map(
  [
    field('letterhead', 'auto'),
    field('layout-group-in-2-columns', 'layout'),
    field('layout-group-in-1-column', 'layout'),
    field('a'),
    field('b'),
    field('c'),
    field('d'),
  ].map((f) => [f.key, f]),
);

const row = (key: string, value = '', title = '') => ({ field: key, title, value, props: {} });

describe('template rows', () => {
  it('expands the flat rows into groups and flattens them back with the counts', () => {
    const sections = [
      row('letterhead'),
      row('layout-group-in-2-columns', '1|2'),
      row('a'),
      row('b'),
      row('c'),
      row('layout-group-in-1-column', '1', 'History'),
      row('d'),
    ];
    const tree = expand(sections, fields);
    expect(tree).toHaveLength(3);
    expect(tree[1].columns?.[0].map((r) => r.field.key)).toEqual(['a']);
    expect(tree[1].columns?.[1].map((r) => r.field.key)).toEqual(['b', 'c']);
    expect(tree[2].group?.map((r) => r.field.key)).toEqual(['d']);
    expect(flatten(tree)).toEqual(sections);
  });

  it('moves a row into a column and refuses a group inside a group', () => {
    const tree = expand([row('layout-group-in-2-columns', '0|0'), row('a'), row('layout-group-in-1-column', '0')], fields);
    const [columns, a, group] = tree;
    const moved = move(tree, a.instanceId, { kind: 'column', id: columns.instanceId, index: 1 }, 0);
    expect(flatten(moved).map((r) => [r.field, r.value])).toEqual([
      ['layout-group-in-2-columns', '0|1'],
      ['a', ''],
      ['layout-group-in-1-column', '0'],
    ]);
    expect(move(moved, group.instanceId, { kind: 'column', id: columns.instanceId, index: 0 }, 0)).toBe(moved);
    expect(insertAt(moved, { kind: 'column', id: columns.instanceId, index: 0 }, 0, group)).toBe(moved);
    expect(flatten(remove(moved, a.instanceId))).toHaveLength(2);
  });

  it('keeps the position when a row is dropped onto its own spot', () => {
    const tree = [place(fields.get('a')!), place(fields.get('b')!)];
    expect(move(tree, tree[0].instanceId, { kind: 'root' }, 1)).toBe(tree);
    expect(move(tree, tree[0].instanceId, { kind: 'root' }, 0)).toBe(tree);
    expect(move(tree, tree[0].instanceId, { kind: 'root' }, 2).map((r) => r.field.key)).toEqual(['b', 'a']);
  });
});

describe('drop-down options', () => {
  const dropdown = (key: string, overrides: Partial<TemplateField> = {}): TemplateField => ({
    ...field(key, 'choice_list'),
    valueType: 'choice',
    hasValue: true,
    ...overrides,
  });
  const cimzia = dropdown('cimzia-dosing', {
    options: [{ group: 'Cimzia', items: ['Week 0', 'Week 2'] }, { group: 'Actemra', items: ['4mg/kg'] }],
  });

  it('opens a catalog drop-down on its catalog options, one per line, so they can be edited', () => {
    expect(place(cimzia).value).toBe('Week 0\nWeek 2\n4mg/kg');
    expect(expand([row('cimzia-dosing')], new Map([[cimzia.key, cimzia]]))[0].value).toBe('Week 0\nWeek 2\n4mg/kg');
  });

  it("keeps a row's own options, and leaves lists with nothing to seed blank", () => {
    expect(place(cimzia, '', 'Mine').value).toBe('Mine');
    expect(place(dropdown('custom-dropdown')).value).toBe('');
    expect(place(field('chief-complaint')).value).toBe('');
    expect(place(dropdown('billing-infusions', { valueType: 'cpt', hasValue: false, options: [] })).value).toBe('');
  });

  it('needs options only where there is no catalog list to fall back on', () => {
    expect(needsOptions(dropdown('custom-dropdown'))).toBe(true);
    expect(needsOptions(cimzia)).toBe(false);
    expect(needsOptions(dropdown('iron-dosing', { valueType: 'multiline' }))).toBe(false);
  });

  it('marks the empty Custom Drop-down, and the API\'s section errors by print order (KAN-2104)', () => {
    const empty = place(dropdown('custom-dropdown'));
    const filled = place(dropdown('custom-dropdown'), '', 'Yes\nNo');
    const group = place(fields.get('layout-group-in-1-column')!);
    const inside = place(fields.get('a')!);
    group.group = [inside];
    const tree = [filled, group, empty];
    expect(rowErrors(tree)).toEqual({ [empty.instanceId]: 'Enter at least one option.' });

    // Flat order: filled, group, inside, empty — the API's second-to-last entry is the row in the group.
    const body = { sections: [{}, {}, { props: ['Select a Text Style.'] }, {}] };
    expect(rowErrors(tree, body)).toEqual({
      [inside.instanceId]: 'Select a Text Style.',
      [empty.instanceId]: 'Enter at least one option.',
    });
    // A list-level message (no fields at all) names no row.
    expect(rowErrors([filled], { sections: ['Add at least one field.'] })).toEqual({});
  });
});

describe('putOption (option chips)', () => {
  const options = ['Iron Labs', 'Labs prior to first dose'];

  it('appends a trimmed option and ignores a blank one', () => {
    expect(putOption(options, '  New lab ')).toEqual({ options: [...options, 'New lab'], error: null });
    expect(putOption(options, '   ')).toEqual({ options, error: null });
  });

  it('refuses a repeat in any case and an over-long option', () => {
    expect(putOption(options, 'iron labs')).toEqual({ options, error: msg.exists('Option') });
    expect(putOption(options, 'x'.repeat(256))).toEqual({ options, error: msg.maxLength('Option', 255) });
  });

  it('replaces the option being edited in place, and may re-case its own text', () => {
    expect(putOption(options, 'Ferritin', 0).options).toEqual(['Ferritin', 'Labs prior to first dose']);
    expect(putOption(options, 'IRON LABS', 0)).toEqual({ options: ['IRON LABS', 'Labs prior to first dose'], error: null });
    expect(putOption(options, 'iron labs', 1).error).toBe(msg.exists('Option'));
  });
});

describe('field types', () => {
  const gender: TemplateField = {
    ...field('patient-gender', 'auto'), valueType: 'choice', hasValue: true, options: [{ group: '', items: ['Female', 'Male', 'Intersex', 'Unknown'] }],
  };
  const labs: TemplateField = { ...field('labs', 'choice_list'), valueType: 'choice', hasValue: true };
  const values = (items: { value: string }[]) => items.map((item) => item.value);

  it('offers a drop-down all three, a header pick (Patient Gender) dropdown or radio, other rows none', () => {
    expect(values(choiceStylesFor(labs))).toEqual(['dropdown', 'radio', 'multiselect']);
    expect(values(choiceStylesFor(gender))).toEqual(['dropdown', 'radio']);
    expect(choiceStylesFor(field('patient-name', 'auto'))).toEqual([]);
    expect(choiceStylesFor(field('chief-complaint'))).toEqual([]);
  });

  it("reads the row's pick, falling back to a dropdown for one it may not take", () => {
    expect(choiceStyleOf({ field: gender, props: { choice_style: 'radio' } }).value).toBe('radio');
    expect(choiceStyleOf({ field: gender, props: { choice_style: 'multiselect' } }).value).toBe('dropdown');
    expect(choiceStyleOf({ field: labs, props: {} }).value).toBe('dropdown');
  });

  it("opens a gender row on the patient form's genders, editable like any drop-down's options", () => {
    expect(takesOwnOptions(gender)).toBe(true);
    expect(takesOwnOptions(field('patient-name', 'auto'))).toBe(false);
    const row = place(gender);
    expect(row.value).toBe('Female\nMale\nIntersex\nUnknown');
    expect(place(gender, 'Gender:', 'F\nM').value).toBe('F\nM');
  });
});
