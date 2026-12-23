import { settingsMasterExportRetrieve } from '../../../../sdk/settings-master-imports';
import type { EntityEnum, SettingsMasterExportRetrieveParams } from '../../../../sdk/schemas';
import { IMPORT_GUIDES } from '../../constants/master-constants/master-import-constants';
import { useCsvDownload } from '../use-csv-download';

/** The table's filters, as the export endpoint takes them. */
export type ExportFilters = Omit<SettingsMasterExportRetrieveParams, 'entity'>;

/**
 * One-click CSV export for an entity tab's Export button: fetches the list
 * from `/api/settings/master/export/` — narrowed by the same filters the table
 * is showing — and hands it to the browser under the same name the import
 * guide's sample file uses, minus `-sample`.
 *
 * `showError` is the PAGE's: `useSnackbar` holds its state per call site, so a
 * second instance in here would toast onto an element nobody renders.
 */
export function useExportEntity(showError: (message: string) => void) {
  // Argument tuple named explicitly: `filename` ignores the filters, so
  // inference alone would settle on the one-argument shape.
  const { download, isBusy } = useCsvDownload<[EntityEnum, ExportFilters?]>(
    (entity, filters = {}) => settingsMasterExportRetrieve({ entity, ...filters }),
    (entity) => IMPORT_GUIDES[entity].sampleFileName.replace('-sample', ''),
    showError,
    'The export could not be downloaded. Please try again.',
  );

  return { exportEntity: download, isExporting: isBusy };
}
