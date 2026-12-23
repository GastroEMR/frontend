import { Box } from '@mui/material';
import { useObjectUrl, versionedPath } from '../../../../hooks/use-object-url';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../../sdk/settings-practice-print-configurations';
import { PracticePrintHeader, useDefaultPrintConfiguration, usePracticeProfiles } from '../../../settings';
import { configLetterheadSx, letterheadSx } from './patient-chart-styles';

/**
 * The practice letterhead, on paper only.
 *
 * Every chart section prints by `window.print()` on itself and its own print
 * rules decide what survives; this band sits above whatever that is. An
 * `<img>` rather than a background: browsers drop background images when
 * printing and print `<img>` regardless. `onScreen` shows it on screen too —
 * the print page previews the sheet before the dialog opens.
 */
export default function ChartPrintLetterhead({ onScreen = false }: { onScreen?: boolean }) {
  // The practice's default print configuration — the same header every other
  // print (notes, interview, schedule, complications…) wears. The band stays
  // mounted on the chart, so the logo is fetched long before Print is pressed.
  const { config } = useDefaultPrintConfiguration();
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id), config.logoUrl)
    : null;
  const { url: logoUrl } = useObjectUrl(logoPath);
  const { selected } = usePracticeProfiles();
  // No profile on file yet: the mark and the name still print — a sheet with
  // no practice on it at all is the thing this band exists to prevent.
  const address = selected?.physicalAddress;
  const facts = selected
    ? [
        [address?.addressLine1, address?.city, [address?.state, address?.zip].filter(Boolean).join(' ')]
          .filter(Boolean)
          .join(', '),
        selected.contactNumber && `Phone: ${selected.contactNumber}`,
        selected.faxNumber && `Fax: ${selected.faxNumber}`,
        selected.groupNpi && `NPI ${selected.groupNpi}`,
      ].filter(Boolean)
    : [];

  if (config) {
    return (
      <Box sx={onScreen ? { mb: 2 } : configLetterheadSx} aria-hidden>
        <PracticePrintHeader config={config} logoSrc={logoUrl} />
      </Box>
    );
  }

  // No print configuration set up yet: the practice profile's own band.
  return (
    <Box sx={onScreen ? { ...(letterheadSx as object), display: 'flex', alignItems: 'center', gap: 3 } : letterheadSx} aria-hidden>
      <img src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="" />
      <Box>
        <h1>{selected?.name || 'GastroEMR Gastroenterology Clinic'}</h1>
        {facts.length > 0 && <p>{facts.join(' · ')}</p>}
      </Box>
    </Box>
  );
}
