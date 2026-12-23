import { useMyDirectoryRecord } from '../../settings/hooks/practice-hooks/practice-use-providers';

/**
 * Whether the signed-in account is a provider. The API serves a provider only
 * their own appointments, wait-list entries and visit notes (KAN-1846), so the
 * schedule's filter rails drop the Provider filter for them.
 */
export function useIsProvider() {
  return useMyDirectoryRecord().record?.type === 'provider';
}
