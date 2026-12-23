import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { ALL_NAV, requiredFor, type NavItem } from './nav-items';
import { FEATURE_ROUTES } from '../../App';

/**
 * Guards the navbar's core invariant: a nav item with no matching route falls
 * through to the `*` catch-all in `App.tsx`, which redirects to /login — so a
 * dead link doesn't 404, it silently looks like the user got logged out. This
 * test is what makes that failure loud. It would have caught `/organizations`.
 */
const routedPaths = new Set(
  FEATURE_ROUTES.map((route) => (route as ReactElement<{ path?: string }>).props.path),
);

/** Dropdown items navigate to their children, so both levels need routes. */
function flatten(items: NavItem[]): NavItem[] {
  return items.flatMap((item) => [item, ...(item.children ? flatten(item.children) : [])]);
}

describe('navigation', () => {
  it.each(flatten(ALL_NAV))('nav item "$label" ($path) has a route', ({ path }) => {
    expect(routedPaths).toContain(path);
  });

  it('registers exactly one route per distinct path', () => {
    const paths = FEATURE_ROUTES.map(
      (route) => (route as ReactElement<{ path?: string }>).props.path,
    );
    expect(paths).toHaveLength(new Set(paths).size);
  });

  it('covers all eleven sections', () => {
    expect(ALL_NAV).toHaveLength(11);
  });

  it('gates every section except Settings on a permission', () => {
    // Adding a section — released or not — without gating it fails here.
    const ungated = ALL_NAV.filter((item) => item.label !== 'Settings' && !item.permission);
    expect(ungated.map((item) => item.label)).toEqual([]);
  });

  it("opens each section on exactly its own code, so the shell's denied-page redirect never loops (KAN-2080)", () => {
    for (const item of ALL_NAV) expect(requiredFor(item.path), item.path).toEqual(item.permission);
  });

  it('gives a page its longest route row, else its section, else nothing', () => {
    expect(requiredFor('/settings/practice/roles/abc')).toBe('users.view_roles');
    expect(requiredFor('/settings/practice')).toContain('users.view_roles');
    expect(requiredFor('/leads/rejected')).toBe('leads.view_leads');
    // A prefix must end at a path boundary: /leadsx is not under /leads.
    expect(requiredFor('/leadsx')).toBeUndefined();
    expect(requiredFor('/settings/provider/profile')).toBeUndefined();
    expect(requiredFor('/profile')).toBeUndefined();
    expect(requiredFor('/encounters/visit/abc')).toContain('schedule.view_encounters');
    expect(requiredFor('/patients/new')).toContain('leads.convert_lead');
    expect(requiredFor('/schedule/check-in/abc')).toContain('schedule.complete_checkin');
  });
});
