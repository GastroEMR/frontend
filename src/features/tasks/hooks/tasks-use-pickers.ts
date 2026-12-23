import { useMemo } from 'react';
import { useSettingsPracticeRolesList } from '../../../sdk/settings-practice-roles';
import { useSettingsPracticeUsersList } from '../../../sdk/settings-practice-users';
import { getSession } from '../../auth/auth-storage';
import type { Recipient } from '../types';

const PAGE = 200;
const STALE = 5 * 60 * 1000;

/** A recipient as one select key: `user:<uuid>` / `role:<uuid>`. */
export const recipientKey = (r: Pick<Recipient, 'kind' | 'id'>) => `${r.kind}:${r.id}`;

/**
 * Everyone a task can go to: me first, then people, then the access roles as
 * groups ("Group · Billing"). One fetch shared by the New Task dialog, the
 * Reassign dialog, the panel's Assignee menu and the filter panel.
 */
export function useRecipientOptions(enabled = true) {
  const users = useSettingsPracticeUsersList({ page_size: PAGE }, { query: { enabled, staleTime: STALE } });
  const roles = useSettingsPracticeRolesList({ page_size: PAGE }, { query: { enabled, staleTime: STALE } });
  const me = getSession();

  const recipients = useMemo<Recipient[]>(() => {
    const people = (users.data?.data.results ?? [])
      .filter((u) => u.status === 'active' || u.uuid === me?.uuid)
      .map<Recipient>((u) => ({ kind: 'user', id: u.uuid, name: u.uuid === me?.uuid ? `${u.full_name} (me)` : u.full_name }))
      .sort((a, b) => (a.id === me?.uuid ? -1 : b.id === me?.uuid ? 1 : a.name.localeCompare(b.name)));
    const groups = (roles.data?.data.results ?? []).map<Recipient>((r) => ({
      kind: 'role', id: r.uuid, name: `Group · ${r.name}`,
    }));
    return [...people, ...groups];
  }, [users.data, roles.data, me?.uuid]);

  return {
    recipients,
    options: recipients.map((r) => ({ key: recipientKey(r), value: r.name })),
    loading: users.isPending || roles.isPending,
    me: me ? { kind: 'user' as const, id: me.uuid, name: me.full_name } : null,
  };
}
