import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { CustomButton, CustomLabel } from '../../../components/common';
import { RHFDatePicker } from '../../../components/common/rhf-wrappers';
import dayjs from '../../../lib/dayjs';
import { requiredDob } from '../../../lib/field-schemas';
import { DATE_FORMAT, TIME_FORMAT } from '../../../lib/formatters';
import { useSchedulingAppointmentsCreate } from '../../../sdk/scheduling-appointments';
import { palette } from '../../../theme/palette';
import AgentWorking from '../../referrals/components/agent-working';
import { TonePill } from '../../referrals/components/referral-badges';
import { CLINIC_PHONE, PAPERWORK, PREP, PROCEDURES, type Slot } from '../data/procedure-orders-data';
import { ORDERS, useProcedureOrders } from '../hooks/use-procedure-orders';

const dobSchema = z.object({ dob: requiredDob() });
type DobValues = z.infer<typeof dobSchema>;

const cardSx = {
  width: '100%', maxWidth: 480, display: 'flex', flexDirection: 'column', gap: 2, p: { xs: 3, sm: 4 }, borderRadius: '16px',
  backgroundColor: palette.common.white, border: `1px solid ${palette.neutral['10']}`,
};
const textSx = { fontSize: 16, lineHeight: 1.55, color: palette.text.secondary };
const timeSx = {
  display: 'block', width: '100%', p: '14px 16px', textAlign: 'left', borderRadius: '10px', font: 'inherit', fontSize: 16, cursor: 'pointer', color: palette.text.primary,
  backgroundColor: palette.common.white, border: `1px solid ${palette.neutral['20']}`, '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: 2 },
};
const alertSx = { p: '12px 14px', borderRadius: '10px', fontSize: 15, backgroundColor: palette.warning.bannerBackground, color: palette.warning['70'] };

function Head({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div>
      <Typography component="h1" sx={{ fontSize: 24, fontWeight: 700, lineHeight: 1.3, color: palette.text.primary }}>{title}</Typography>
      {children ? <Typography sx={[textSx, { mt: 0.5 }] as never}>{children}</Typography> : null}
    </div>
  );
}

/**
 * The page a patient's private link opens: pick one of the times staff approved, then read the prep. A design on the
 * dummy data only: the route does not exist on the real API.
 */
export default function PickATimePage() {
  const [params] = useSearchParams();
  const order = ORDERS.find(({ id }) => id === params.get('order'));
  const run = useProcedureOrders();
  const create = useSchedulingAppointmentsCreate();
  const queryClient = useQueryClient();
  const [known, setKnown] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [picked, setPicked] = useState<Slot>();
  const [justGone, setJustGone] = useState(false);
  // For the demo: someone else books the time this patient picks next, while they are booking it.
  const [race, setRace] = useState(false);
  const { control, handleSubmit, reset } = useForm<DobValues>({ resolver: zodResolver(dobSchema), defaultValues: { dob: '' } });

  const progress = order && run.progressOf(order);
  const times = order ? run.timesOf(order) : [];
  const booked = progress?.booked;
  const asked = Boolean(progress?.stopped && progress.offered);
  const live = Boolean(progress?.offered && !progress.stopped);
  const phone = <Box component="a" href={`tel:${CLINIC_PHONE.replace(/\D/g, '')}`} sx={{ fontWeight: 700, whiteSpace: 'nowrap', color: palette.primary.main }}>{CLINIC_PHONE}</Box>;

  /** Looked at again now, since nothing is held while the patient thinks. */
  const book = () => {
    if (!order || !picked) return;
    setPicked(undefined);
    if (race) run.take(picked.id);
    if (race || !times.some(({ id }) => id === picked.id)) { setRace(false); setJustGone(true); return; }
    run.record(order, { booked: picked, bookedAt: dayjs().toISOString() }, 'The patient picked a time. The agent booked it');
    // The dummy schedule turns these names into a booking (`dummy-data/data/schedule.ts`), so it is on the calendar too.
    const visit = {
      mrn: order.mrn, provider_name: order.provider, type_name: order.type, start_datetime: picked.start, end_datetime: dayjs(picked.start).add(PROCEDURES[order.type].minutes, 'minute').toISOString(), reason: order.reason, place_name: picked.place,
    };
    void create.mutateAsync({ data: visit as never }).then(() => queryClient.invalidateQueries());
  };

  let body: ReactNode;
  if (!order || !live && !asked) {
    body = <Head title="This link has ended">Please call us on {phone} and we will find a time together.</Head>;
  } else if (!known) {
    body = (
      <Box component="form" noValidate sx={{ display: 'grid', gap: 2 }} onSubmit={handleSubmit(({ dob }) => { const right = dayjs(dob).format('YYYY-MM-DD') === order.dob; setKnown(right); setWrong(!right); })}>
        <Head title="Pick a time for your visit">First, please confirm your date of birth.</Head>
        {wrong ? <Typography role="alert" sx={alertSx}>That does not match. Please check it, or call us on {phone}.</Typography> : null}
        <Box><CustomLabel label="Date of Birth" isRequired /><RHFDatePicker<DobValues> name="dob" control={control} maxDate={dayjs()} /></Box>
        <CustomButton type="submit">Continue</CustomButton>
      </Box>
    );
  } else if (picked) {
    body = <AgentWorking title="Booking your time" steps={['Checking that the time is still free', 'Booking it']} pace={900} onDone={book} />;
  } else if (booked) {
    body = (
      <>
        <CheckIcon sx={{ fontSize: 48, color: palette.positive['70'] }} />
        <Head title="You are booked">Your {PROCEDURES[order.type].plain} with {order.provider}</Head>
        <Typography sx={{ fontSize: 18, fontWeight: 700, color: palette.text.primary }}>{dayjs(booked.start).format(`dddd, ${DATE_FORMAT}`)}<br />{dayjs(booked.start).format(TIME_FORMAT)}</Typography>
        <Typography sx={textSx}>{booked.place}</Typography>
        <Box sx={{ display: 'grid', gap: 1, p: 2, borderRadius: '10px', backgroundColor: palette.primary['00'] }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>How to prepare</Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 15, lineHeight: 1.6 }}>{PREP.map((line) => <li key={line}>{line}</li>)}</Box>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Sample wording. The clinic supplies the final instructions.</Typography>
        </Box>
        <Box sx={{ display: 'grid', gap: 1, p: 2, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}` }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>Forms and consent</Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 15, lineHeight: 1.6 }}>{PAPERWORK.map((line) => <li key={line}>{line}</li>)}</Box>
        </Box>
        {progress?.prepRead
          ? <Typography role="status" sx={{ fontSize: 15, fontWeight: 600, color: palette.positive['70'] }}>Thank you. We will remind you 3 days, 1 day and 12 hours before.</Typography>
          : <CustomButton onClick={() => run.record(order, { prepRead: true }, 'The patient read the prep instructions')}>I have read this</CustomButton>}
        <Typography sx={textSx}>Need to change it? Call {phone}.</Typography>
      </>
    );
  } else if (asked) {
    body = <Head title="We will call you">Someone from the clinic will call to find a time that suits you. You can also call {phone}.</Head>;
  } else {
    body = (
      <>
        <Head title={`Hello, ${order.name.split(' ')[0]}`}>Pick a time for your {PROCEDURES[order.type].plain} with {order.provider}.{new Set(times.map(({ place }) => place)).size > 1 ? ' The times are at two places, so please check where each one is.' : ''}</Head>
        {justGone ? <Typography role="alert" sx={alertSx}>Sorry, that time has just gone. {times.length ? 'These are still free.' : 'No other time is left, so we will call you.'}</Typography> : null}
        {times.map((slot) => (
          <Box key={slot.id} component="button" type="button" sx={timeSx} onClick={() => { setJustGone(false); setPicked(slot); }}>
            <strong>{dayjs(slot.start).format(`dddd, ${DATE_FORMAT}`)}</strong><br />{dayjs(slot.start).format(TIME_FORMAT)}<br /><Box component="span" sx={{ fontSize: 14, color: palette.text.secondary }}>{slot.place}</Box>
          </Box>
        ))}
        <CustomButton variant="outline" onClick={() => run.record(order, { stopped: `None of the times suited the patient. Call ${order.phone}.` }, 'The patient asked for other times. The agent asked the front desk to call')}>None of these work for me</CustomButton>
      </>
    );
  }

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2.5, px: 2, py: { xs: 2, sm: 5 }, backgroundColor: palette.neutral['05'] }}>
      <Box component="img" src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" sx={{ height: 30 }} />
      <Box component="main" sx={cardSx}>{body}</Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '8px 16px', fontSize: 13, '& a, & button': { p: 0, border: 0, background: 'none', font: 'inherit', fontWeight: 600, color: palette.primary.main, cursor: 'pointer', textDecoration: 'underline' } }}>
        <Box sx={{ flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
        <span>For the demo:</span>
        {order && live && !known ? <button type="button" onClick={() => reset({ dob: order.dob })}>Fill in the birth date</button> : null}
        {known && live && !picked && !booked && times.length > 1 ? <button type="button" aria-pressed={race} onClick={() => setRace(!race)}>{race ? 'Someone else will take the time you pick. Undo' : 'Someone else takes the time I pick'}</button> : null}
        <Link to={order ? `/schedule/procedures?order=${order.id}` : '/schedule/procedures'}>Staff view</Link>
      </Box>
    </Box>
  );
}
