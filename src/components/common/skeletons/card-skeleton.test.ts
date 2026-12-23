import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CardSkeleton } from './card-skeleton';

describe('CardSkeleton', () => {
  it('renders one heading blank plus a label and a control per field', () => {
    const html = renderToStaticMarkup(createElement(CardSkeleton, { fields: 3 }));
    const blanks = html.match(/<span class="MuiSkeleton-root/g)?.length ?? 0;
    expect(blanks).toBe(1 + 3 * 2);
  });
});
