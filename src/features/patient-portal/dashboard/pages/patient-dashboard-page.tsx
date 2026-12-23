import dayjs from '../../../../lib/dayjs';
import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { CustomButton, ListEmptyState } from '../../../../components/common';
import { DATE_FORMAT, TIME_FORMAT, formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { getSession } from '../../../auth/auth-storage';
import { useUpcomingAppointments } from '../../appointment';
import { usePortalInterview } from '../../forms';
import { usePortalNotifications } from '../../layouts/use-portal-notifications';
import { useRecentConversations, whenLabel } from '../../messages';
import CollectionsNotice from '../../components/collections-notice';
import PortalCard from '../components/portal-card';
import { greetingSummary } from '../utils/dashboard-greeting';

const rowSx = {
  display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', py: 1.25, textAlign: 'left',
  borderBottom: `1px solid ${palette.neutral['10']}`, '&:last-of-type': { borderBottom: 0 },
} as const;
const oneLine = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;

const RowsSkeleton = () => (
  <Box aria-busy>
    {[0, 1].map((i) => <Skeleton key={i} variant="text" height={44} />)}
  </Box>
);

/**
 * THE DASHBOARD — a greeting, then four cards two by two.
 *
 *     Welcome back, Henna
 *     Upcoming Appointment         Messages
 *     Current Medication           Forms & Consents
 *
 * The rule every card follows: show the few things a patient checks at a
 * glance, and let "More ↗" go to the screen with the rest. **Nothing is only
 * available here.**
 *
 * Appointments, Messages and Forms read their section's hook (through its
 * `index.ts`); Medication is its empty state until its API lands.
 * `greetingSummary` (`dashboard-greeting.ts`) counts what the cards show.
 *
 * ONE GRID, TWO COLUMNS, dropping to one below `md`.
 */
export default function PatientDashboardPage() {
  const navigate = useNavigate();
  const user = getSession();
  const firstName = user?.first_name || 'there';
  const { interview, isLoading: formLoading } = usePortalInterview();
  const { unreadCount, unreadLoading } = usePortalNotifications();
  const upcoming = useUpcomingAppointments();
  const messages = useRecentConversations();
  // The one real form so far; a submitted one is no longer outstanding.
  const form = interview && !interview.is_locked ? interview : null;

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box component="section">
        <Typography
          component="h1"
          sx={{
            fontSize: { xs: 20, md: 23 },
            fontWeight: 700,
            letterSpacing: '-0.015em',
            color: palette.text.primary,
          }}
        >
          Welcome back, {firstName}
        </Typography>
        {/* A placeholder until the form read lands — the line counts it, and
            would otherwise rewrite itself a beat after the page appears. */}
        {formLoading || upcoming.isLoading || unreadLoading ? (
          <Skeleton variant="text" width={320} height={22} sx={{ mt: 0.5 }} />
        ) : (
          <Typography sx={{ mt: 0.5, fontSize: 14, color: palette.text.secondary }}>
            {greetingSummary({ appointments: upcoming.count, forms: form ? 1 : 0, unread: unreadCount })}
          </Typography>
        )}
      </Box>

      <CollectionsNotice />

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
          alignItems: 'stretch',
        }}
      >
        <PortalCard icon="calendar_month" title="Upcoming Appointment" moreHref="/patient/appointment">
          {upcoming.isLoading ? (
            <RowsSkeleton />
          ) : upcoming.isError ? (
            <ListEmptyState icon="calendar_month" title="Couldn't load your appointments" text="Please try again." />
          ) : upcoming.appointments.length === 0 ? (
            <ListEmptyState
              icon="calendar_month"
              title="No upcoming appointments"
              text="Your next visits will appear here once they are booked."
            />
          ) : (
            upcoming.appointments.map((a) => (
              <ButtonBase key={a.uuid} sx={rowSx} onClick={() => navigate('/patient/appointment')}>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary, ...oneLine }}>
                    {dayjs(a.start_datetime).format(`ddd, ${DATE_FORMAT} · ${TIME_FORMAT}`)}
                  </Typography>
                  <Typography sx={{ fontSize: 13, color: palette.text.secondary, ...oneLine }}>
                    {[a.provider.name, a.appointment_type?.name, a.visit_mode === 'telehealth' ? 'Virtual' : 'In-Person']
                      .filter(Boolean).join(' · ')}
                  </Typography>
                </Box>
              </ButtonBase>
            ))
          )}
        </PortalCard>

        <PortalCard icon="chat_bubble" title="Messages" moreHref="/patient/messages">
          {messages.isLoading ? (
            <RowsSkeleton />
          ) : messages.isError ? (
            <ListEmptyState icon="chat_bubble" title="Couldn't load your messages" text="Please try again." />
          ) : messages.threads.length === 0 ? (
            <ListEmptyState
              icon="chat_bubble"
              title="No messages"
              text="Messages from the practice will appear here."
            />
          ) : (
            messages.threads.map((t) => (
              <ButtonBase key={t.id} sx={rowSx} onClick={() => navigate(`/patient/messages?thread=${t.id}`)}>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: t.unread_count ? 700 : 600, color: palette.text.primary, ...oneLine }}>
                    {t.participant?.person?.name ?? 'Care team'}
                  </Typography>
                  <Typography sx={{ fontSize: 13, color: palette.text.secondary, ...oneLine }}>
                    {t.last_message_preview || 'No messages yet'}
                  </Typography>
                </Box>
                <Box sx={{ flexShrink: 0, display: 'grid', justifyItems: 'end', gap: 0.5 }}>
                  <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{whenLabel(t.last_message_at)}</Typography>
                  {t.unread_count > 0 && (
                    <Box
                      component="span"
                      aria-label={`${t.unread_count} unread`}
                      sx={{ minWidth: 18, px: 0.5, borderRadius: 9, fontSize: 11, fontWeight: 700, textAlign: 'center', color: palette.solid.white, backgroundColor: palette.primary.main }}
                    >
                      {t.unread_count}
                    </Box>
                  )}
                </Box>
              </ButtonBase>
            ))
          )}
        </PortalCard>

        <PortalCard icon="link" title="Current Medication" moreHref="/patient/health-records">
          <ListEmptyState
            icon="medication"
            title="No current medication"
            text="Medication on your record will appear here."
          />
        </PortalCard>

        <PortalCard icon="assignment" title="Forms & Consents" moreHref="/patient/forms">
          {formLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }} aria-busy aria-label="Loading forms">
              <Box sx={{ flex: 1 }}>
                <Skeleton variant="text" width="60%" height={22} />
                <Skeleton variant="text" width="40%" height={18} />
              </Box>
              <Skeleton variant="rounded" width={110} height={32} sx={{ borderRadius: '8px' }} />
            </Box>
          ) : form ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
                  Patient Interview Form
                </Typography>
                <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                  Intake · Sent {formatDate(form.created_at)}
                </Typography>
              </Box>
              <CustomButton variant="outline" size="sm" onClick={() => navigate('/patient/forms/interview')}>
                {form.status === 'IN_PROGRESS' ? 'Continue Form' : 'Start Form'}
              </CustomButton>
            </Box>
          ) : (
            <ListEmptyState
              icon="assignment"
              title="No forms to complete"
              text="Forms the practice sends you will appear here."
            />
          )}
        </PortalCard>
      </Box>
    </Box>
  );
}
