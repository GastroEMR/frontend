import { useState } from 'react';
import { Box, ButtonBase, Tooltip, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { STEPS, type StepKey } from '../constants/steps';
import type { StepStatus } from '../types';

interface StepRailProps {
  current: StepKey;
  statusOf: (id: StepKey) => StepStatus;
  /** A substep's own marker; null for the log tabs, which carry none. */
  substepStatusOf?: (id: string) => StepStatus | null;
  substep?: string | null;
  onSelect: (id: StepKey, substep?: string) => void;
}

const MARKER_LABEL: Record<StepStatus | 'current', string> = {
  complete: 'Complete', 'in-progress': 'In progress', current: 'Current step', todo: 'Not started',
};

/** The marker: complete = filled green check, in progress = amber clock, current = green ring with a dot, to do = grey ring. */
function Marker({ status, active, small }: { status: StepStatus; active: boolean; small?: boolean }) {
  const size = small ? 12 : 16;
  const base = { width: size, height: size, flexShrink: 0, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' as const };
  const label = MARKER_LABEL[status === 'todo' && active ? 'current' : status];
  if (status === 'complete') return <Box component="span" role="img" aria-label={label} sx={{ ...base, backgroundColor: palette.primary.main, color: palette.solid.white }}><MaterialSymbol name="done" size={small ? 9 : 11} /></Box>;
  if (status === 'in-progress') return <Box component="span" role="img" aria-label={label} sx={{ ...base, backgroundColor: palette.warning['50'], color: palette.solid.white }}><MaterialSymbol name="schedule" size={small ? 9 : 11} /></Box>;
  return (
    <Box component="span" role="img" aria-label={label} sx={{ ...base, border: `1.5px solid ${active ? palette.primary.main : palette.neutral['20']}`, backgroundColor: palette.solid.white }}>
      {active && <Box component="span" sx={{ width: small ? 5 : 7, height: small ? 5 : 7, borderRadius: '50%', backgroundColor: palette.primary.main }} />}
    </Box>
  );
}

/**
 * The seven steps down the left (design `encv__stepper`): a marker, the
 * label, a caret where there are substeps. Pressing the open step folds its
 * substeps away; pressing another step opens it on its first substep.
 * Tooltips read "{label} — {role}", as the design's do.
 */
export default function StepRail({ current, statusOf, substepStatusOf, substep, onSelect }: StepRailProps) {
  const [folded, setFolded] = useState(false);
  return (
    <Box component="nav" aria-label="Encounter steps">
      <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        {STEPS.map((step) => {
          const status = statusOf(step.id);
          const active = step.id === current;
          const open = active && step.substeps.length > 0 && !folded;
          return (
            <Box component="li" key={step.id} sx={{ borderRadius: '8px', border: `1px solid ${active ? palette.primary.main : 'transparent'}`, backgroundColor: active ? palette.primary['00'] : 'transparent' }}>
              <Tooltip title={`${step.label} — ${step.role}`} placement="right" enterDelay={400}>
                <ButtonBase
                  onClick={() => { if (active) setFolded((v) => !v); else { setFolded(false); onSelect(step.id); } }}
                  aria-current={active ? 'step' : undefined} aria-expanded={step.substeps.length ? open : undefined}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.25, width: '100%', justifyContent: 'flex-start', textAlign: 'left', px: 1.25, py: 0.875, borderRadius: '8px', fontSize: 13, fontWeight: active ? 600 : 500, color: active ? palette.primary['70'] : palette.text.primary, '&:hover': { backgroundColor: active ? palette.primary['00'] : palette.neutral['05'] } }}
                >
                  <Marker status={status} active={active} />
                  <Box component="span" sx={{ minWidth: 0, flex: 1 }}>{step.label}</Box>
                  {step.substeps.length > 0 && (
                    <Box component="span" aria-hidden sx={{ display: 'inline-flex', transition: 'transform 120ms ease-out', transform: open ? 'rotate(180deg)' : 'none' }}>
                      <MaterialSymbol name="keyboard_arrow_down" size={16} />
                    </Box>
                  )}
                </ButtonBase>
              </Tooltip>
              {open && (
                <Box component="ol" sx={{ listStyle: 'none', m: 0, p: '0 6px 6px 6px', display: 'flex', flexDirection: 'column', gap: 0.125 }}>
                  {step.substeps.map((sub) => {
                    const on = sub.id === substep;
                    const subStatus = substepStatusOf?.(sub.id) ?? null;
                    return (
                      <li key={sub.id}>
                        <Tooltip title={subStatus ? `${MARKER_LABEL[subStatus]}${sub.note ? ` — ${sub.note}` : ''}` : sub.note ?? ''} placement="right" enterDelay={400}>
                          <ButtonBase
                            onClick={() => onSelect(step.id, sub.id)} aria-current={on ? 'true' : undefined}
                            sx={{ width: '100%', justifyContent: 'flex-start', gap: 1, pl: 3.25, pr: 1, py: 0.5, borderRadius: '6px', fontSize: 12.5, fontWeight: on ? 600 : 400, color: on ? palette.primary['70'] : palette.text.secondary, backgroundColor: on ? palette.primary['00'] : 'transparent', '&:hover': { backgroundColor: palette.primary['00'] } }}
                          >
                            {subStatus
                              ? <Marker small status={subStatus} active={on} />
                              : <Typography component="span" aria-hidden sx={{ fontSize: 10, color: on ? palette.primary.main : palette.neutral['30'] }}>●</Typography>}
                            {sub.label}
                          </ButtonBase>
                        </Tooltip>
                      </li>
                    );
                  })}
                </Box>
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
