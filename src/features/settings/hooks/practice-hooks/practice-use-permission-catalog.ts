import { useMemo } from 'react';
import { useSettingsPracticePermissionsList } from '../../../../sdk/settings-practice-roles';
import type { PermissionDefinition } from '../../../../sdk/schemas';
import {
  moduleLabelOf,
  moduleOf,
  sectionOf,
} from '../../constants/practice-constants/permission-catalog';
import type { PermissionModule } from '../../types';

/** One identity for "not loaded yet", so the grouping below re-runs only on real data. */
const EMPTY: PermissionDefinition[] = [];

/**
 * The catalog grouped for the editor: module → section → permissions.
 *
 * One pass rather than a filter per section: 203 permissions regrouped on every
 * keystroke of the search box would be work done for nothing.
 */
export const groupIntoModules = (catalog: PermissionDefinition[]): PermissionModule[] => {
  const modules = new Map<string, PermissionModule>();

  catalog.forEach((permission) => {
    const id = moduleOf(permission.code);

    if (!modules.has(id)) {
      modules.set(id, { id, label: moduleLabelOf(permission), sections: [], total: 0 });
    }

    const entry = modules.get(id)!;
    const sectionName = sectionOf(permission);
    let section = entry.sections.find((candidate) => candidate.name === sectionName);

    if (!section) {
      section = { name: sectionName, permissions: [] };
      entry.sections.push(section);
    }

    section.permissions.push(permission);
    entry.total += 1;
  });

  return [...modules.values()];
};

/**
 * Every action a user can take, grouped for the editor.
 *
 * The catalog is static server-side — it changes only when the backend ships —
 * so it is fetched once and never refetched for the life of the tab. That is
 * what makes it affordable to hold the whole list rather than a page of it.
 */
export function usePermissionCatalog() {
  const query = useSettingsPracticePermissionsList({
    query: { staleTime: Infinity, gcTime: Infinity },
  });

  const catalog = query.data?.data ?? EMPTY;
  const modules = useMemo(() => groupIntoModules(catalog), [catalog]);

  return {
    catalog,
    modules,
    /** What the editor's "x / y permissions" counts against. */
    total: catalog.length,
    isPending: query.isPending,
  };
}
