import { useSettingsPracticeRolesList } from '../../../../sdk/settings-practice-roles';
import { ALL_ROLES_PAGE_SIZE } from '../../constants/practice-constants/role-constants';
import type { RoleType } from '../../types';
import type { SelectOption } from '../../../../lib/select-options';
import { getSession } from '../../../auth/auth-storage';

/**
 * The roles of one kind, as options for an account drawer's Role select.
 *
 * `type` is required rather than optional, because there is no drawer that
 * should offer both. A role's type is the one thing its 203 toggles cannot say
 * — whether the person is seeing patients — so offering Billing Specialist
 * when onboarding a clinician, or Physician when adding a receptionist, is
 * offering a choice that is wrong before it is made. Filtered by the API, so
 * the picker cannot drift from what the roles screen defines.
 *
 * The whole list in one request: a practice defines tens of roles, and a
 * picker offering only the first twenty would silently hide the one somebody
 * is meant to hold.
 *
 * Includes the protected role. It cannot be *edited*, which is a different
 * thing from cannot be *held* — somebody has to be the super admin. Only a
 * Super Admin may hand it out or take it away (the API refuses anyone else),
 * so for everyone else it is listed — a holder's row still reads right — but
 * cannot be picked.
 */
export function usePracticeRoleOptions(type: RoleType) {
  const query = useSettingsPracticeRolesList({ type, page_size: ALL_ROLES_PAGE_SIZE });

  const isSuperAdmin = Boolean(getSession()?.is_super_admin);
  const roles: (SelectOption & { disabled?: boolean })[] = (query.data?.data.results ?? []).map((role) => ({
    value: role.uuid,
    label: role.name,
    disabled: Boolean(role.is_protected) && !isSuperAdmin,
  }));

  return {
    /* The rows themselves as well as the options, because the user drawer
       saves the chosen role's *name* as the job title and needs to look it up
       from the uuid the select writes. */
    roles,
    /** For `CustomSelect`/`RHFSelect`, which take `{ value, label }`. */
    options: roles,
  };
}

/**
 * Whether a person's row may be switched off or archived by the signed-in
 * user: anyone's but a Super Admin's, which only another Super Admin may touch
 * (the API refuses everyone else). Same cached list as the drawers' pickers.
 */
export function useCanToggleAccount() {
  const query = useSettingsPracticeRolesList({ page_size: ALL_ROLES_PAGE_SIZE });
  const protectedRole = (query.data?.data.results ?? []).find((role) => role.is_protected)?.uuid;
  const isSuperAdmin = Boolean(getSession()?.is_super_admin);
  return (accessRole: string | null | undefined) => isSuperAdmin || !protectedRole || accessRole !== protectedRole;
}
