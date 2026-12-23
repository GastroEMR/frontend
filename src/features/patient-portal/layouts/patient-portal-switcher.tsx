import { useState, type MouseEvent } from 'react';
import { Box, ButtonBase, Menu, MenuItem, Typography } from '@mui/material';
import { ConfirmationPopUp, MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';
import type { PortalChart } from '../../../sdk/schemas';
import { usePortalCharts } from '../hooks/use-portal-charts';
import {
  switcherChevronSx,
  switcherNameSx,
  switcherRowMetaSx,
  switcherSx,
  switcherTriggerNameSx,
} from './patient-portal-layout-styles';

/**
 * Whose record the portal is showing — and, when there is more than one, how
 * to change it.
 *
 * IT RENDERS NOTHING FOR ALMOST EVERYONE. Only a guarantor reaches more than
 * one record, so `canSwitch` is false for every ordinary patient and the top
 * bar is exactly the one they have always seen. That is why this is a
 * `return null` rather than a disabled control: a picker with one option is a
 * question with one answer.
 *
 * It lives in `layouts/` because the top bar is its only consumer. The portal's
 * root `components/` folder is for shapes EVERY section uses, and the rule
 * there is to promote on the second consumer, not the first.
 */
export default function PatientPortalSwitcher() {
  const { charts, active, selectChart, canSwitch } = usePortalCharts();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  /** The record picked but not yet confirmed. */
  const [pending, setPending] = useState<PortalChart | null>(null);

  if (!canSwitch || !active) return null;

  /*
   * A pick opens a confirmation; it does not switch.
   *
   * Everything on screen changes at once — appointments, medications, billing,
   * documents — and the person doing it is a parent who may have several
   * records in front of them. An accidental tap that silently repaints every
   * screen with a different child's data is worth one question first, and this
   * is the one moment where asking costs nothing: nothing has been typed and
   * nothing is lost by saying no.
   */
  const choose = (chart: PortalChart) => {
    setAnchor(null);
    if (chart.patient_uuid !== active.patient_uuid) setPending(chart);
  };

  const confirm = () => {
    if (pending) {
      // Not in an effect. The switch is a thing somebody did, and doing it here
      // keeps the cache drop in the same breath as the choice — see
      // `usePortalCharts.selectChart` for why the ORDER inside it matters.
      selectChart(pending.patient_uuid);
      setPending(null);
    }
  };

  return (
    <>
      <ButtonBase
        onClick={(event: MouseEvent<HTMLElement>) => setAnchor(event.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        // The label says what the control DOES, not just what it holds — the
        // bell and the avatar beside it are named the same way.
        aria-label={`Viewing records for ${active.full_name}. Change patient.`}
        sx={switcherSx}
      >
        <MaterialSymbol name="person" size={16} />
        {/* Both hidden below `sm`, where this is a 36px icon button — the
            arithmetic is in `switcherSx`. The `aria-label` above still names
            the record, so nothing is lost to a screen reader either. */}
        <Typography component="span" sx={switcherTriggerNameSx}>
          {active.full_name}
        </Typography>
        <Box sx={switcherChevronSx}>
          <MaterialSymbol name="keyboard_arrow_down" size={16} />
        </Box>
      </ButtonBase>

      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { minWidth: 240, mt: 1 } } }}
      >
        <Box
          sx={{
            px: 2,
            py: 1.25,
            borderBottom: `1px solid ${palette.neutral['10']}`,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.08em',
            color: palette.text.secondary,
          }}
        >
          VIEWING RECORDS FOR
        </Box>

        {charts.map((chart) => (
          <MenuItem
            key={chart.patient_uuid}
            selected={chart.patient_uuid === active.patient_uuid}
            onClick={() => choose(chart)}
            sx={{ gap: 1.5, py: 1 }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={switcherNameSx}>{chart.full_name}</Typography>
              {/* "You" for your own row, and the relationship for the rest —
                  already phrased from the reader's side by the API, so a child
                  reads as "Child" and not as the "Parent" the chart stores. */}
              <Typography sx={switcherRowMetaSx}>
                {chart.is_self ? 'You' : chart.relationship}
              </Typography>
            </Box>
          </MenuItem>
        ))}
      </Menu>

      <ConfirmationPopUp
        open={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={confirm}
        title="Switch Record?"
        confirmLabel="Switch"
        message="Are you sure you want to switch to this record? Every screen will show their information until you switch back."
      />
    </>
  );
}
