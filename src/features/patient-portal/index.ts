export { patientPortalRoutes } from './routes';
export { PORTAL_NAV, PORTAL_ROOT_PATH, type PortalNavItem } from './layouts/patient-portal-nav';

/*
 * The portal's own shared UI — the shapes every section uses.
 *
 * Two, and that is the point. `PortalCard` used to be here and moved into
 * `dashboard/components/` when the audit showed the dashboard was its only
 * consumer: promote on the SECOND consumer, not the first. `PortalTag` earns
 * its place because three sections' data files key their tags on its tone
 * type, and `PortalPlaceholder` because seven pages render it.
 */
export { default as PortalTag, type PortalTagTone } from './components/portal-tag';
export {
  default as PortalPlaceholder,
  type PortalPlaceholderProps,
} from './components/portal-placeholder';
