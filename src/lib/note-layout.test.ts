import { describe, expect, it } from 'vitest';
import { groupSize, layoutBlocks } from './note-layout';

type Row = { key: string; value?: string };
const read = (row: Row) => ({ fieldKey: row.key, value: row.value ?? '' });

describe('layoutBlocks', () => {
  it('splits a two-column group in halves and titles a one-column group', () => {
    const rows: Row[] = [
      { key: 'letterhead' },
      { key: 'layout-group-in-2-columns', value: '4' },
      { key: 'a' },
      { key: 'b' },
      { key: 'c' },
      { key: 'd' },
      { key: 'layout-group-in-1-column', value: '2' },
      { key: 'e' },
      { key: 'f' },
      { key: 'g' },
    ];
    const blocks = layoutBlocks(rows, read);
    expect(blocks.map((block) => block.kind)).toEqual(['row', 'columns', 'group', 'row']);
    const columns = blocks[1];
    if (columns.kind !== 'columns') throw new Error('expected columns');
    expect(columns.left.map((row) => row.key)).toEqual(['a', 'b']);
    expect(columns.right.map((row) => row.key)).toEqual(['c', 'd']);
  });

  it('reads an explicit left|right split', () => {
    expect(groupSize('1|3')).toEqual({ count: 4, left: 1 });
    expect(groupSize('4')).toEqual({ count: 4, left: null });
    expect(groupSize('')).toEqual({ count: 0, left: null });
    const rows: Row[] = [{ key: 'layout-group-in-2-columns', value: '1|2' }, { key: 'a' }, { key: 'b' }, { key: 'c' }];
    const block = layoutBlocks(rows, read)[0];
    if (block.kind !== 'columns') throw new Error('expected columns');
    expect(block.left.map((row) => row.key)).toEqual(['a']);
    expect(block.right.map((row) => row.key)).toEqual(['b', 'c']);
  });

  it('treats a group with no count, or past the end, as plain rows', () => {
    const blocks = layoutBlocks([{ key: 'layout-group-in-2-columns' }, { key: 'a' }], read);
    expect(blocks.map((block) => block.kind)).toEqual(['row', 'row']);
    const short = layoutBlocks([{ key: 'layout-group-in-1-column', value: '5' }, { key: 'a' }], read);
    expect(short).toHaveLength(1);
    expect(short[0].kind === 'group' && short[0].rows).toHaveLength(1);
  });
});
