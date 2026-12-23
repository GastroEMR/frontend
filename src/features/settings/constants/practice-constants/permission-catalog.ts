/**
 * Reading a permission code.
 *
 * The catalog itself is no longer here. It lives in the backend
 * (`settings/practice/permissions.py`) and arrives from
 * `GET /settings/practice/permissions/` via `usePermissionCatalog()` — one list,
 * so the codes the editor renders and the codes a save is validated against
 * cannot drift.
 *
 * What stays are these three: pure string functions over the shape the API
 * returns, used to lay the catalog out. Codes are `<module>.<action>` and
 * `group` is `Parent — Section` (or just `Parent` for a module's general
 * actions), which is what the rail and the section cards are built from.
 */
import type { PermissionDefinition } from '../../../../sdk/schemas';

/** The module a code belongs to — everything before the first dot. */
export const moduleOf = (code: string): string => code.split('.')[0];

/** The section a permission renders under, from its `Parent — Section` group. */
export const sectionOf = (permission: PermissionDefinition): string => {
  const [, section] = permission.group.split(' — ');
  return section ?? 'General';
};

/** The module's display label, from the first half of the group. */
export const moduleLabelOf = (permission: PermissionDefinition): string =>
  permission.group.split(' — ')[0];

/** A section's "Notifications" toggle — always its last row (`notify_*`). */
export const isNotifyCode = (code: string): boolean => code.includes('.notify_');

/**
 * The Notifications toggle rule, applied to a draft going from `before` to `after`:
 * switching any other permission of a section on switches its Notifications on
 * (it can be switched off again), and a section with no other permission left on
 * cannot keep it — so it can never be on alone. The backend drops an orphan too.
 */
export const applyNotifyRule = (
  before: Set<string>,
  after: Set<string>,
  catalog: PermissionDefinition[],
): Set<string> => {
  const next = new Set(after);
  const sections = new Map<string, string[]>();
  catalog.forEach(({ code, group }) => sections.set(group, [...(sections.get(group) ?? []), code]));

  sections.forEach((codes) => {
    const notify = codes.find(isNotifyCode);
    if (!notify) return;
    const others = codes.filter((code) => code !== notify);
    if (!others.some((code) => next.has(code))) next.delete(notify);
    else if (others.some((code) => next.has(code) && !before.has(code))) next.add(notify);
  });

  return next;
};
