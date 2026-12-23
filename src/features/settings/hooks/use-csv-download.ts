import { useState } from 'react';
import { downloadCsv } from '../../../lib/csv';
import { describeApiError } from '../../../lib/api-error';

/**
 * One busy flag around "fetch a CSV from the API and hand it to the browser".
 *
 * `fetchCsv`'s arguments are the download's — an entity, a search — and
 * `filename` sees the same ones. Errors go to `onError` as a sentence.
 */
export function useCsvDownload<A extends unknown[]>(
  fetchCsv: (...args: A) => Promise<{ data?: unknown }>,
  filename: (...args: A) => string,
  onError: (message: string) => void,
  fallbackMessage: string,
) {
  const [isBusy, setIsBusy] = useState(false);

  const download = async (...args: A) => {
    setIsBusy(true);
    try {
      const response = await fetchCsv(...args);
      downloadCsv(filename(...args), String(response.data ?? ''));
    } catch (error) {
      onError(describeApiError(error, fallbackMessage));
    } finally {
      setIsBusy(false);
    }
  };

  return { download, isBusy };
}
