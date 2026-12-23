import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ConfirmationPopUp from './confirmation-pop-up';

// The dialog portals its body, which server rendering leaves empty; the
// buttons are what this test is about, so render them straight through.
vi.mock('../custom-dialog/custom-dialog', () => ({
  default: ({ children }: { children: ReactNode }) => createElement('div', null, children),
}));

const render = (loading: boolean, extra: Record<string, string> = {}) =>
  renderToStaticMarkup(
    createElement(ConfirmationPopUp, {
      open: true,
      onClose: () => undefined,
      onConfirm: () => undefined,
      message: 'Delete it?',
      loading,
      ...extra,
    }),
  );

describe('ConfirmationPopUp loading', () => {
  it('locks both buttons while the action is in flight', () => {
    const html = render(true);
    expect(html.match(/<button[^>]*disabled=""/g)?.length ?? 0).toBe(2);
    expect(html).toContain('MuiCircularProgress-root');
  });

  it('leaves both buttons live otherwise', () => {
    const html = render(false);
    expect(html).not.toMatch(/<button[^>]*disabled=""/);
  });
});

describe('ConfirmationPopUp labels', () => {
  it('renders custom confirm and cancel labels', () => {
    const html = render(false, { confirmLabel: 'Delete Note', cancelLabel: 'Keep it' });
    expect(html).toContain('Delete Note');
    expect(html).toContain('Keep it');
  });

  it('defaults to Confirm / Cancel', () => {
    const html = render(false);
    expect(html).toContain('>Confirm<');
    expect(html).toContain('>Cancel<');
  });
});
