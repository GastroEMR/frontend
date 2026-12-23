import { inventoryMedicationsExportList } from '../../../sdk/inventory';
import { useCsvDownload } from '../../settings/hooks/use-csv-download';

/**
 * One-click CSV of the medication catalogue.
 *
 * The file comes from the server, not from the rows in the table: the list is
 * paginated, so exporting client-side could only ever save the page on screen.
 * The current search goes with it, so the file matches what the user is
 * looking at — just all of it.
 *
 * `showError` is the PAGE's: `useSnackbar` holds its state per call site, so a
 * second instance in here would toast onto an element nobody renders.
 */
export function useMedicationExport(showError: (message: string) => void) {
  const { download, isBusy } = useCsvDownload(
    (search: string) => {
      const trimmed = search.trim();
      return inventoryMedicationsExportList(trimmed ? { search: trimmed } : undefined);
    },
    () => 'medications.csv',
    showError,
    'The export could not be downloaded. Please try again.',
  );

  return { exportMedications: download, isExporting: isBusy };
}
