import { Box, Divider, Skeleton, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';
import { thinScrollbarSx } from '../../../theme/scrollbar';
import SettingsCard from '../components/settings-card';
import { settingsCards } from '../data/settings-cards';
import { useMyDirectoryRecord } from '../hooks/practice-hooks/practice-use-providers';
import { requiredFor } from '../../navbar/nav-items';
import { usePermissionCheck } from '../../auth/hooks/use-permissions';

/**
 * Settings landing page: a "Settings" heading, a rule, then the group cards.
 *
 * `AppLayout` supplies the navbar and page chrome, so this renders only the
 * section's own content.
 *
 * From `md` up the page is exactly as tall as the space `AppLayout` gives it and
 * clips: the cards divide that height between them and each scrolls its own row
 * list, so the page never grows a scrollbar however many rows a group holds.
 * Below `md` the single- and two-column stacks cannot fit on screen at a usable
 * card size, so the layout returns to normal flow and `AppLayout` scrolls.
 */
export default function SettingsPage() {
  /* The Provider card is only for accounts with a clinical profile. Staff are
   * `type: 'user'` in the directory, so the card is filtered out for them — and
   * held as a skeleton until the record lands, so the grid never shifts. */
  const { record, isLoading } = useMyDirectoryRecord();
  /* Each row only when the role grants its page — the same map the shell's
   * page guard reads — and a card only while it has a row left. */
  const can = usePermissionCheck();
  const cards = settingsCards
    .filter((c) => (record?.type === 'provider' || isLoading || c.id !== 'provider'))
    .map((c) => ({ ...c, items: c.items.filter((item) => can(requiredFor(item.to))) }))
    .filter((c) => c.items.length > 0);

  return (
    <Box
      sx={{
        px: { xs: 2, sm: 3 },
        py: { xs: 2, sm: 3 },
        display: 'flex',
        flexDirection: 'column',
        height: { md: '100%' },
        overflow: { md: 'hidden' },
      }}
    >
      <Typography
        component="h1"
        sx={{
          fontSize: { xs: 18, sm: 20 },
          fontWeight: 600,
          color: palette.text.primary,
          flexShrink: 0,
        }}
      >
        Settings
      </Typography>

      <Divider sx={{ mt: 2, mb: 3, borderColor: palette.divider, flexShrink: 0 }} />

      {/*
        Four cards per row on large screens, stepping down with the viewport.
        Explicit column counts (rather than `auto-fill`) keep the row count
        predictable, which matters because the rows split a fixed height.

        `gridAutoRows: 1fr` is what makes every card the same height and the set
        of them consume the page exactly. `minmax` guards the short-viewport
        case: rather than crushing cards to a few pixels, rows hold a floor and
        this container takes the overflow — so the spill is still contained here
        and never reaches the window.
      */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, 1fr)',
            md: 'repeat(3, 1fr)',
            lg: 'repeat(4, 1fr)',
          },
          gridAutoRows: { md: 'minmax(180px, 1fr)' },
          gap: { xs: 2, sm: 2.5 },
          alignItems: 'stretch',
          flex: { md: 1 },
          minHeight: 0,
          overflowY: { md: 'auto' },
          ...thinScrollbarSx,
        }}
      >
        {cards.map((card) =>
          card.id === 'provider' && isLoading ? (
            <Skeleton
              key={card.id}
              variant="rounded"
              sx={{ height: { xs: 180, md: '100%' }, maxHeight: { md: 400 }, borderRadius: '12px' }}
            />
          ) : (
            <SettingsCard key={card.id} title={card.title} icon={card.icon} data={card.items} />
          ),
        )}
      </Box>
    </Box>
  );
}
