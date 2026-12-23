import { Box } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { EdgeScroller, PillTabs } from '../../../components/common';
import { APPOINTMENT_COUNT, PROCEDURE_PATIENT_COUNT, SERVICE_COUNT } from '../constants/general-reports';
import CountReport from './count-report';

const CONFIGS = [SERVICE_COUNT, PROCEDURE_PATIENT_COUNT, APPOINTMENT_COUNT];
const TABS = CONFIGS.map((config) => ({ value: config.name, label: config.title }));

/** The General reports on one page, one at a time like the Time Report's tables; the tab lives in the URL. */
export default function GeneralReport() {
  const [params, setParams] = useSearchParams();
  const config = CONFIGS.find((entry) => entry.name === params.get('tab')) ?? CONFIGS[0];

  return (
    // `key`: each report opens with its own fresh filters and grouping. The tabs ride in the report's
    // first row so its Total Count can sit across from them.
    <CountReport
      key={config.name}
      config={config}
      tabs={(
        // minWidth 0: as a flex item it would otherwise grow to the tabs' full width and push the
        // row past a phone screen; capped, the tab strip scrolls sideways instead.
        // EdgeScroller: shows a chevron when a tab is cut off, like the Claims status tabs.
        <Box data-no-print sx={{ minWidth: 0, maxWidth: '100%' }}>
          <EdgeScroller contentSx={{ display: 'flex' }}>
            <PillTabs
              value={config.name}
              options={TABS}
              onChange={(tab) => setParams(tab === CONFIGS[0].name ? {} : { tab }, { replace: true })}
              ariaLabel="General reports"
            />
          </EdgeScroller>
        </Box>
      )}
    />
  );
}
