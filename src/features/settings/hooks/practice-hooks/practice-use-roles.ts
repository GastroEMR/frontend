import { useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import {
  getSettingsPracticeRolesListQueryKey,
  getSettingsPracticeRolesRetrieveQueryKey,
  useSettingsPracticeRolesCreate,
  useSettingsPracticeRolesDestroy,
  useSettingsPracticeRolesList,
  useSettingsPracticeRolesPartialUpdate,
  useSettingsPracticeRolesPermissionsUpdate,
  useSettingsPracticeRolesRetrieve,
} from '../../../../sdk/settings-practice-roles';
import type { PermissionDefinition, Role as ApiRole } from '../../../../sdk/schemas';
import { ROLE_ROWS_PER_PAGE } from '../../constants/practice-constants/role-constants';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import { getAuthMeRetrieveQueryKey } from '../../../../sdk/auth';
import type { PracticeRole, RoleType } from '../../types';
import type { RoleFormValues } from '../../components/practice-components/role-form-schema';
import { applyNotifyRule } from '../../constants/practice-constants/permission-catalog';

/** The modules a clinician works in, as opposed to only reads. */
const CLINICAL_MODULES = [
  'patients',
  'chart',
  'schedule',
  'encounters',
  'tasks',
  'referrals',
  'communications',
  'complications',
];

/**
 * Codes a clinical role never holds (KAN-1846: a provider sees only their own
 * appointments; the Procedure section's Sign Encounter is staff-only; KAN-2533: a
 * provider's Time Report is their own, read-only). The server ignores them on a
 * clinical role; the editor hides them.
 */
export const NOT_FOR_CLINICAL = [
  'schedule.view_all_appointments',
  'encounters.sign_encounter',
  'reports.view_all_time',
  'reports.edit_time_entry',
];

/** The catalog a role of this type may be granted from. */
export const catalogForType = (type: RoleType, catalog: PermissionDefinition[]) =>
  type === 'clinical' ? catalog.filter((permission) => !NOT_FOR_CLINICAL.includes(permission.code)) : catalog;

/**
 * The permissions a brand-new role starts with, from its type.
 *
 * What `RoleType`'s doc comment promises: `staff` starts able to view and no
 * more; `clinical` adds writes in the modules a clinician works in, because a
 * role that can see a chart but not write one is not a clinical role.
 *
 * Neither type starts with everything. There used to be an `admin` that did,
 * and it was one dropdown away from an accidental super admin — a role that
 * grants everything is now made by ticking everything, deliberately, in the
 * editor.
 *
 * A starting point, never the last word: whoever creates the role goes
 * straight to the editor afterwards. It exists so a new role is never created
 * granting *more* than its creator meant to.
 */
export const seedCodesForType = (
  type: RoleType,
  catalog: PermissionDefinition[],
): string[] => {
  const codes = catalogForType(type, catalog).map((permission) => permission.code);
  const readable = codes.filter((code) => /\.view(_|$)/.test(code));

  const seed =
    type === 'staff'
      ? readable
      : [...readable, ...codes.filter((code) => CLINICAL_MODULES.includes(code.split('.')[0]))];

  // Each seeded section starts with its Notifications toggle on, as a hand-ticked one would.
  return [...applyNotifyRule(new Set(), new Set(seed), catalog)];
};

/**
 * One API row -> the feature's own shape.
 *
 * The `id` it produces **is** the `uuid` — that is what hook params and React
 * list keys use; there is no integer id on the wire.
 */
export const fromApiRole = (row: ApiRole): PracticeRole => ({
  id: row.uuid,
  name: row.name,
  type: row.type as RoleType,
  description: row.description ?? '',
  userCount: row.user_count,
  createdBy: row.created_by_name,
  createdAt: row.created_at,
  updatedBy: row.updated_by_name,
  updatedAt: row.updated_at,
  permissions: row.codes ?? [],
  isProtected: row.is_protected,
});

/** Every role write invalidates the same list. */
const useRoleMutation = <T,>(
  useGenerated: (options: { mutation: { onSuccess: () => void } }) => T,
) => useInvalidatingMutation(useGenerated, getSettingsPracticeRolesListQueryKey());

/**
 * The roles list, its paging, and the writes the list makes.
 *
 * Server-backed throughout: search, paging and the count are all the API's, so
 * the total under the table is the real one rather than the size of whatever
 * happens to be loaded. Same shape as `usePracticeLocations`, which is the
 * closest sibling.
 */
export function usePracticeRoles(query = '') {
  const [rowsPerPage, setRowsPerPage] = useState(ROLE_ROWS_PER_PAGE);

  /*
   * Changing the search has to send the reader back to page 1 — page 4 of a
   * list that now has one is an empty table. Held as an anchor rather than
   * reset from an effect, so the right page is used on the same render that
   * changed the search, with no flash of the wrong request.
   */
  const signature = JSON.stringify({ query, rowsPerPage });
  const [pageAnchor, setPageAnchor] = useState({ signature, index: 0 });
  const page = pageAnchor.signature === signature ? pageAnchor.index : 0;

  const listQuery = useSettingsPracticeRolesList(
    {
      page: page + 1, // the API paginates from 1; the paginator counts from 0
      page_size: rowsPerPage,
      ...(query.trim() ? { search: query.trim() } : {}),
    },
    // Without this the table blanks between keystrokes and between pages,
    // which reads as "no roles match" for as long as the request takes.
    { query: { placeholderData: keepPreviousData } },
  );

  const createRole = useRoleMutation(useSettingsPracticeRolesCreate);
  const updateRole = useRoleMutation(useSettingsPracticeRolesPartialUpdate);
  const deleteRole = useRoleMutation(useSettingsPracticeRolesDestroy);

  const visibleRoles = useMemo(
    () => (listQuery.data?.data.results ?? []).map(fromApiRole),
    [listQuery.data],
  );

  /**
   * Soft delete. The protected role is refused here as well as in the UI: a
   * menu item can be hidden, but the API is the only place that cannot be
   * bypassed — and it refuses this too.
   */
  const handleDelete = (id: string) => deleteRole.mutateAsync({ uuid: id });

  /**
   * Creates or updates the role record itself — name, type, description.
   *
   * A new role's codes are seeded from its type; an edit leaves them alone,
   * because changing the type of a role somebody has already configured must
   * not silently rewrite what it grants. The permissions editor is the only
   * thing that changes codes after creation.
   */
  const handleSave = (
    values: RoleFormValues,
    id: string | null,
    catalog: PermissionDefinition[],
  ) =>
    id
      ? updateRole.mutateAsync({
          uuid: id,
          data: {
            name: values.name.trim(),
            type: values.type as RoleType,
            description: values.description.trim(),
          },
        })
      : createRole.mutateAsync({
          data: {
            name: values.name.trim(),
            type: values.type as RoleType,
            description: values.description.trim(),
            codes: seedCodesForType(values.type as RoleType, catalog),
          },
        });

  const matchedRows = listQuery.data?.data.count ?? 0;

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) =>
    setPageAnchor({ signature, index: next });

  const handleRowsPerPageChange = (next: number) => setRowsPerPage(next);

  return {
    visibleRoles,
    matchedRows,
    totalPages: Math.ceil(matchedRows / rowsPerPage),
    page,
    rowsPerPage,
    isLoading: listQuery.isPending,
    handlePageChange,
    handleRowsPerPageChange,
    handleDelete,
    handleSave,
  };
}

/** One role by id, for the editor. `null` until it arrives, or if it is unknown. */
export function useRole(id: string | undefined) {
  const query = useSettingsPracticeRolesRetrieve(id ?? '', {
    // No id means the route matched nothing — do not ask for `roles//`.
    query: { enabled: Boolean(id) },
  });

  return {
    role: query.data ? fromApiRole(query.data.data) : null,
    // A missing id is not "still loading" — it is a route that will never load.
    isPending: Boolean(id) && query.isPending,
    notFound: !id || query.isError,
  };
}

/**
 * Owns one role's permission draft.
 *
 * The draft is a `Set` of granted codes held apart from the saved role, so
 * Discard is a reset rather than a reload, and the change count is a diff
 * against what the server last confirmed.
 *
 * Takes a **loaded** role, never null. The initialiser below runs once, so a
 * null-then-loaded role would seed empty and stay empty; the editor is
 * therefore mounted only once its role has arrived, and keyed on the role id so
 * React remounts it with a correct initial draft when you switch roles. No
 * effect, and no state to keep in sync.
 *
 * `catalog` is passed in rather than fetched here: the page already holds it
 * for the rail, and the diff has to run over every code, not the granted ones.
 */
export function useRolePermissionDraft(role: PracticeRole, catalog: PermissionDefinition[]) {
  // A clinical role's hidden codes are not counted, and the next save drops them.
  const savedCodes = () =>
    new Set(role.type === 'clinical' ? role.permissions.filter((code) => !NOT_FOR_CLINICAL.includes(code)) : role.permissions);
  const [draft, setDraft] = useState<Set<string>>(savedCodes);

  const saveMutation = useInvalidatingMutation(useSettingsPracticeRolesPermissionsUpdate, [
    getSettingsPracticeRolesListQueryKey(),
    getSettingsPracticeRolesRetrieveQueryKey(role.id),
    // An admin editing the role they hold sees it at once, not on their next call.
    getAuthMeRetrieveQueryKey(),
  ]);

  /** Codes whose value differs from the saved role — what a save would change. */
  const changedCodes = useMemo(() => {
    const saved = new Set(role.permissions);
    const changed: Record<string, boolean> = {};

    catalog.forEach(({ code }) => {
      const now = draft.has(code);
      if (now !== saved.has(code)) changed[code] = now;
    });

    return changed;
  }, [draft, role, catalog]);

  const isDirty = Object.keys(changedCodes).length > 0;

  const isGranted = (code: string) => draft.has(code);

  /** Sets a batch of codes at once — one row, one section, or everything. */
  const setCodes = (codes: string[], granted: boolean) => {
    setDraft((current) => {
      const next = new Set(current);
      codes.forEach((code) => (granted ? next.add(code) : next.delete(code)));
      return applyNotifyRule(current, next, catalog);
    });
  };

  const toggleCode = (code: string) => setCodes([code], !draft.has(code));

  const clearAll = () => setDraft(new Set());

  const discard = () => setDraft(savedCodes());

  /**
   * Sends the whole granted list, not the diff.
   *
   * Idempotent, so a retry is harmless, and two editors racing cannot
   * interleave into a state neither asked for. `changedCodes` stays, but only
   * to render "12 unsaved changes".
   */
  const save = () => saveMutation.mutateAsync({ uuid: role.id, data: { codes: [...draft] } });

  /**
   * How many of a set of codes are granted.
   *
   * Always called with a section's *full* permission list, never the
   * search-filtered subset — a pill that counted only the visible rows would
   * report "Fully enabled" for a section with one matching row granted and
   * nine hidden rows off.
   */
  const countGranted = (permissions: PermissionDefinition[]) =>
    permissions.reduce((total, permission) => total + (draft.has(permission.code) ? 1 : 0), 0);

  return {
    draft,
    grantedCount: draft.size,
    changedCodes,
    isDirty,
    // Off the saved role, not a local clock: it is what the server recorded.
    savedAt: role.updatedAt,
    isSaving: saveMutation.isPending,
    isGranted,
    toggleCode,
    setCodes,
    clearAll,
    discard,
    save,
    countGranted,
  };
}
