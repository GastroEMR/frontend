import { Box, ButtonBase, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { CHECKIN_SECTIONS, type CheckInSectionId } from '../../constants/check-in';

interface CheckInRailProps {
  current: CheckInSectionId;
  isDone: (id: CheckInSectionId) => boolean;
  onSelect: (id: CheckInSectionId) => void;
}

/**
 * Every step down one side, each with its own done mark (design `cin__rail`).
 * It never scrolls away: "what is still outstanding" gets asked from the
 * middle of a long consent. On a phone it lies flat and scrolls sideways.
 */
export default function CheckInRail({ current, isDone, onSelect }: CheckInRailProps) {
  return (
    <Box
      component="nav"
      aria-label="Check-in steps"
      sx={{
        p: { xs: 1, md: 1.25 },
        border: `1px solid ${palette.neutral['10']}`,
        borderRadius: '12px',
        backgroundColor: palette.solid.white,
        overflow: { xs: 'auto hidden', md: 'hidden auto' },
      }}
    >
      <Box component="ol" sx={{ display: 'flex', flexDirection: { xs: 'row', md: 'column' }, gap: 0.25, listStyle: 'none', m: 0, p: 0 }}>
        {CHECKIN_SECTIONS.map((section) => {
          const done = isDone(section.id);
          const active = section.id === current;
          return (
            <li key={section.id}>
              <ButtonBase
                onClick={() => onSelect(section.id)}
                aria-current={active ? 'step' : undefined}
                aria-label={done ? `${section.title} (done)` : undefined}
                sx={{
                  display: 'flex', alignItems: 'center', gap: 1, width: '100%', justifyContent: 'flex-start',
                  px: 1.25, py: 0.875, borderRadius: '6px', textAlign: 'left', whiteSpace: { xs: 'nowrap', md: 'normal' },
                  fontSize: 13, lineHeight: 1.3, fontWeight: active ? 600 : 400,
                  color: done || active ? palette.text.primary : palette.text.secondary,
                  border: `1px solid ${active ? palette.primary.main : 'transparent'}`,
                  backgroundColor: active ? palette.primary['00'] : 'transparent',
                  '&:hover': { backgroundColor: active ? palette.primary['00'] : palette.neutral['05'] },
                }}
              >
                <Box
                  component="span"
                  aria-hidden
                  sx={{
                    width: 14, height: 14, flexShrink: 0, borderRadius: '50%', display: 'inline-flex',
                    alignItems: 'center', justifyContent: 'center',
                    border: `1.5px solid ${done || active ? palette.primary.main : palette.neutral['20']}`,
                    backgroundColor: done ? palette.primary.main : palette.solid.white,
                    color: palette.solid.white,
                  }}
                >
                  {done && <MaterialSymbol name="done" size={10} />}
                </Box>
                <Box component="span" sx={{ minWidth: 0, flex: 1 }}>{section.title}</Box>
                {section.optional && (
                  <Typography component="span" sx={{ ml: 'auto', pl: 1.5, fontSize: 10.5, color: palette.text.secondary }}>
                    Optional
                  </Typography>
                )}
              </ButtonBase>
            </li>
          );
        })}
      </Box>
    </Box>
  );
}
