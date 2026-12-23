import { useState } from 'react';
import type { MouseEvent } from 'react';
import type { ImportBatch } from '../../../../sdk/schemas';
import { settingsMasterImportsErrorsRetrieve } from '../../../../sdk/settings-master-imports';
import { useCsvDownload } from '../use-csv-download';

/**
 * Downloads the rows the importer rejected as `row, <original columns>, reason`.
 *
 * Shared by the drawer button and the table's Fail chip. The count comes from
 * `failed_count`; a file-level failure (bad header, encoding) has none, so the
 * label drops the number and the CSV carries the batch message instead.
 */
export function useDownloadImportErrors(batch: ImportBatch) {
  const [error, setError] = useState<string | null>(null);
  const { download: run, isBusy } = useCsvDownload(
    () => settingsMasterImportsErrorsRetrieve(batch.uuid),
    () => `${batch.file_name.replace(/\.[^.]+$/, '')}-failed-rows.csv`,
    setError,
    'The failed rows could not be downloaded. Please try again.',
  );

  const download = (event: MouseEvent) => {
    // The table row opens the details drawer on click; a download is not that.
    event.stopPropagation();
    setError(null);
    return run();
  };

  const label = batch.failed_count > 0
    ? `Download failed rows (${batch.failed_count.toLocaleString()})`
    : 'Download failed rows';

  return { download, isDownloading: isBusy, error, label };
}
