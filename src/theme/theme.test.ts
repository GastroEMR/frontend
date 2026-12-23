import { describe, it, expect } from 'vitest';
import theme, { palette } from './index';

/**
 * `CustomDrawer` raises itself to `theme.zIndex.drawer + 200`, which is above
 * MUI's default modal layer. Every dropdown, dialog and picker opened inside a
 * drawer is on that modal layer, so if it ever sinks back below the drawer they
 * all render behind it — which is what happened to the Locations multi-select
 * in the provider drawer.
 *
 * Stated as a relationship rather than as numbers: raising the drawer is the
 * change that breaks this, and it should fail here rather than in a screenshot.
 */
const DRAWER_Z = theme.zIndex.drawer + 200;

describe('theme z-index ladder', () => {
  it('puts popups above a drawer', () => {
    expect(theme.zIndex.modal).toBeGreaterThan(DRAWER_Z);
  });

  it('puts toasts above popups, and tooltips above everything', () => {
    expect(theme.zIndex.snackbar).toBeGreaterThan(theme.zIndex.modal);
    expect(theme.zIndex.tooltip).toBeGreaterThan(theme.zIndex.snackbar);
  });
});

describe('theme tooltip', () => {
  it('is white with dark text', () => {
    const tooltip = theme.components?.MuiTooltip?.styleOverrides?.tooltip as Record<string, unknown>;
    expect(tooltip.backgroundColor).toBe(palette.solid.white);
    expect(tooltip.color).toBe(palette.text.primary);
  });
});
