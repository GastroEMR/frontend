import { settingsPracticeRolesExportList } from '../../../../sdk/settings-practice-roles';
import { useCsvDownload } from '../use-csv-download';

/**
 * The Roles tab's Export button: the roles the table is showing, as the API's permission matrix.
 * The search goes with it, so the file matches the table rather than every role.
 */
export function useExportRoles(showError: (message: string) => void) {
  const { download, isBusy } = useCsvDownload(
    (search: string) => settingsPracticeRolesExportList(search.trim() ? { search: search.trim() } : undefined),
    () => 'roles-and-permissions.csv',
    showError,
    'The export could not be downloaded. Please try again.',
  );

  return { exportRoles: download, isExporting: isBusy };
}
