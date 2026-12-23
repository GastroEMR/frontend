import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { PORTAL_NAV, PORTAL_ROOT_PATH } from './patient-portal-nav';
import { patientPortalRoutes } from '../routes';

/**
 * The portal's core invariant, and the reason it is worth a test: a nav row
 * with no matching route falls through to the `*` catch-all in `App.tsx`,
 * which redirects to sign-in. So a dead link does not 404 — it silently looks
 * to the patient like they were logged out. This is what makes that loud.
 *
 * Same guard the EHR's navbar carries (`features/navbar/nav-items.test.ts`),
 * for the same reason.
 */

/** The routes live one level down, inside the layout route. */
const layout = patientPortalRoutes[0] as ReactElement<{ children: ReactElement[] }>;
const routedPaths = new Set(
  layout.props.children.map((route) => (route as ReactElement<{ path?: string }>).props.path),
);

describe('patient portal navigation', () => {
  it.each(PORTAL_NAV)('nav item "$label" ($path) has a route', ({ path }) => {
    expect(routedPaths).toContain(path);
  });

  it('registers exactly one route per distinct path', () => {
    const paths = layout.props.children.map(
      (route) => (route as ReactElement<{ path?: string }>).props.path,
    );
    expect(paths).toHaveLength(new Set(paths).size);
  });

  it('routes bare /patient, so the portal has a front page', () => {
    expect(routedPaths).toContain('/patient');
  });

  it('opens on a section the nav actually lists', () => {
    // `PORTAL_HOME.patient` in `auth-storage` points here after sign-in; a
    // root path missing from the nav would land a patient on a screen whose
    // sidebar row does not light up.
    expect(PORTAL_NAV.map((item) => item.path)).toContain(PORTAL_ROOT_PATH);
  });

  it('gives every section a unique id — the sidebar keys its highlight on it', () => {
    const ids = PORTAL_NAV.map((item) => item.id);
    expect(ids).toHaveLength(new Set(ids).size);
  });

  it('derives each id from its own path, which is what the sidebar matches on', () => {
    // `patient-portal-sidebar` reads the section off `pathname.split('/')[2]`.
    // An id that does not equal that segment highlights nothing.
    for (const item of PORTAL_NAV) {
      expect(item.path.split('/')[2]).toBe(item.id);
    }
  });
});
