import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { CustomButton, CustomInput, CustomLabel } from '../../../components/common';
import { RHFDatePicker } from '../../../components/common/rhf-wrappers';
import dayjs from '../../../lib/dayjs';
import { requiredDob } from '../../../lib/field-schemas';
import { DATE_FORMAT, TIME_FORMAT } from '../../../lib/formatters';
import { useSchedulingAppointmentsCreate } from '../../../sdk/scheduling-appointments';
import { palette } from '../../../theme/palette';
import AgentWorking from '../../referrals/components/agent-working';
import { TonePill } from '../../referrals/components/referral-badges';
import { CLINIC_PHONE, packetFor, PAPERWORK, PREP, PROCEDURES, type Slot } from '../data/procedure-orders-data';
import { benefitAnswers, followUpTime, ORDERS, packetOf, prepStepsOf, reminderTimes, useProcedureOrders } from '../hooks/use-procedure-orders';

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

/** A packet item answered in the patient's own words. A nurse reads it; the agent does not judge it. */
function OwnWords({ id, saved, onSave }: { id: string; saved?: string; onSave: (text: string) => void }) {
  const [text, setText] = useState(saved ?? '');
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
      <Box sx={{ flex: 1 }}><CustomInput name={`packet-${id}`} placeholder="Type your answer" ariaLabel="Your answer" value={text} bgWhite onChange={(event) => setText(event.target.value)} /></Box>
      <CustomButton size="md" variant={saved && saved === text.trim() ? 'primary' : 'outline'} disabled={!text.trim()} onClick={() => onSave(text.trim())}>{saved && saved === text.trim() ? 'Saved ✓' : 'Save'}</CustomButton>
    </Box>
  );
}

/**
 * Questions about insurance benefits: the agent answers the listed ones from the insurance check. Anything else goes
 * to billing as a task, and the patient is told billing will call.
 */
function BenefitQuestions({ answers, asked, onAsk }: { answers: [string, string][]; asked?: string; onAsk: (text: string) => void }) {
  const [open, setOpen] = useState<string>();
  const [text, setText] = useState('');
  return (
    <Box sx={{ display: 'grid', gap: 1, p: 2, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}` }}>
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>Questions about your insurance benefits</Typography>
      {answers.map(([question, answer]) => (
        <Box key={question}>
          <Box component="button" type="button" aria-expanded={open === question} onClick={() => setOpen(open === question ? undefined : question)} sx={{ p: 0, border: 0, background: 'none', font: 'inherit', fontSize: 15, fontWeight: 600, textAlign: 'left', cursor: 'pointer', color: palette.primary.main }}>{question}</Box>
          {open === question ? <Typography sx={{ mt: 0.5, fontSize: 15, lineHeight: 1.5, color: palette.text.secondary }}>{answer}</Typography> : null}
        </Box>
      ))}
      {asked ? <Typography role="status" sx={{ fontSize: 15, fontWeight: 600, color: palette.positive['70'] }}>We sent your question to our billing team. They will call you.</Typography> : (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1 }}><CustomInput name="billing-question" placeholder="Another question" ariaLabel="Another question for billing" value={text} bgWhite onChange={(event) => setText(event.target.value)} /></Box>
          <CustomButton size="md" variant="outline" disabled={!text.trim()} onClick={() => onAsk(text.trim())}>Ask billing</CustomButton>
        </Box>
      )}
      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Sample questions. The answers come from our check of your insurance.</Typography>
    </Box>
  );
}

/**
 * The page a patient's private link opens: pick one of the times staff approved, pay the pre-procedure fee, then read the prep. A design on the
 * dummy data only: the route does not exist on the real API.
 */
export default function PickATimePage() {
  const [params] = useSearchParams();
  const order = ORDERS.find(({ id }) => id === params.get('order'));
  const run = useProcedureOrders();
  const create = useSchedulingAppointmentsCreate();
  const queryClient = useQueryClient();
  // Opened on the office tablet by staff, with the patient in front of them: who it is, is already known.
  const office = params.get('at') === 'office';
  const [known, setKnown] = useState(office);
  const [wrong, setWrong] = useState(false);
  const [picked, setPicked] = useState<Slot>();
  const [justGone, setJustGone] = useState(false);
  // For the demo: someone else books the time this patient picks next, while they are booking it.
  const [race, setRace] = useState(false);
  // The pre-procedure fee: the card payment running, and a card the bank refused. Test mode: no card is charged.
  const [paying, setPaying] = useState(false);
  const [refused, setRefused] = useState(false);
  const { control, handleSubmit, reset } = useForm<DobValues>({ resolver: zodResolver(dobSchema), defaultValues: { dob: '' } });

  const progress = order && run.progressOf(order);
  const times = order ? run.timesOf(order) : [];
  const booked = progress?.booked;
  const items = order ? packetFor(order.type) : [];
  const packet = packetOf(progress ?? {}, items);
  const followUp = order?.followUp && booked ? followUpTime(booked.start, order.followUp.days) : undefined;
  const asked = Boolean(progress?.stopped && progress.offered);
  const live = Boolean(progress?.offered && !progress.stopped);
  const fee = order ? `$${PROCEDURES[order.type].fee}` : '';
  const questions = order ? (
    <BenefitQuestions answers={benefitAnswers(order)} asked={progress?.billingAsked} onAsk={(text) => run.record(order, { billingAsked: text, billingDone: undefined }, `The patient asked about their insurance benefits: "${text}". The agent opened a task for billing`)} />
  ) : null;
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
  } else if (paying) {
    body = <AgentWorking title="Taking the payment" steps={['Waiting for the card', 'Asking the bank', 'Saving the receipt']} pace={1000} onDone={() => { setPaying(false); if (order) run.record(order, { feePaid: dayjs().toISOString() }, `The patient paid the pre-procedure fee of ${fee}`); }} />;
  } else if (booked) {
    body = (
      <>
        <CheckIcon sx={{ fontSize: 48, color: palette.positive['70'] }} />
        <Head title="You are booked">Your {PROCEDURES[order.type].plain} with {order.provider}</Head>
        <Typography sx={{ fontSize: 18, fontWeight: 700, color: palette.text.primary }}>{dayjs(booked.start).format(`dddd, ${DATE_FORMAT}`)}<br />{dayjs(booked.start).format(TIME_FORMAT)}</Typography>
        <Typography sx={textSx}>{booked.place}</Typography>
        <Box sx={{ display: 'grid', gap: 1, p: 2, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}` }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>Pre-procedure fee: {fee}</Typography>
          {progress?.feePaid ? <Typography role="status" sx={{ fontSize: 15, fontWeight: 600, color: palette.positive['70'] }}>Paid. Thank you.</Typography> : (
            <>
              <Typography sx={textSx}>Please pay the pre-procedure fee now, by card.</Typography>
              {refused ? <Typography role="alert" sx={alertSx}>Your card was not accepted, and nothing was charged. Try again, or call {phone}.</Typography> : null}
              <CustomButton onClick={() => { setRefused(false); setPaying(true); }}>Pay {fee} now</CustomButton>
            </>
          )}
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Sample amount. The practice sets the fee for each procedure. Test mode: no card is charged.</Typography>
        </Box>
        <Box sx={{ display: 'grid', gap: 1, p: 2, borderRadius: '10px', backgroundColor: palette.primary['00'] }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>How to prepare</Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 15, lineHeight: 1.6 }}>{PREP.map((line) => <li key={line}>{line}</li>)}</Box>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Sample wording. The clinic supplies the final instructions.</Typography>
        </Box>
        <Box sx={{ display: 'grid', gap: 1, p: 2, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}` }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>Forms and consent</Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 15, lineHeight: 1.6 }}>{PAPERWORK.map((line) => <li key={line}>{line}</li>)}</Box>
        </Box>
        <Box sx={{ display: 'grid', gap: 1.5, p: 2, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}` }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>Please go through each line ({packet.done} of {packet.total})</Typography>
          {items.map((item) => {
            const answer = progress?.packet?.[item.id];
            const set = (value: string) => {
              const next = { ...progress?.packet, [item.id]: value };
              const complete = items.every(({ id }) => next[id]);
              run.record(order, { packet: next, prepRead: complete || progress?.prepRead }, item.kind === 'question' ? `The patient answered ${value} to "${item.text}"${value === item.flag ? '. The agent asked a clinician to read it' : ''}` : item.kind === 'words' ? `The patient wrote in their own words: "${value}"` : `The patient ticked "${item.text}"`);
            };
            if (item.kind === 'words') {
              return (
                <Box key={item.id} sx={{ display: 'grid', gap: 0.75 }}>
                  <Typography sx={{ fontSize: 15, color: palette.text.primary }}>{item.text}</Typography>
                  <OwnWords id={item.id} saved={answer} onSave={set} />
                </Box>
              );
            }
            return (
              <Box key={item.id} sx={{ display: 'grid', gap: 0.75 }}>
                <Typography sx={{ fontSize: 15, color: palette.text.primary }}>{item.text}</Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  {(item.kind === 'question' ? ['Yes', 'No'] : ['Read']).map((value) => (
                    <CustomButton key={value} size="md" variant={answer === value ? 'primary' : 'outline'} aria-pressed={answer === value} onClick={() => set(value)}>{value === 'Read' ? (answer ? 'I understand ✓' : 'I understand') : value}</CustomButton>
                  ))}
                </Box>
              </Box>
            );
          })}
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Sample wording. The clinic supplies the final text.</Typography>
        </Box>
        {packet.flagged.length ? <Typography role="status" sx={alertSx}>Thank you for telling us. A nurse or your doctor will call you about this before your visit. Do not change any medicine until then.</Typography> : null}
        {packet.complete ? <Typography role="status" sx={{ fontSize: 15, fontWeight: 600, color: palette.positive['70'] }}>Thank you. We will remind you on {reminderTimes(booked.start).map((at) => dayjs(at).format(`ddd ${TIME_FORMAT}`)).join(', ')}. We never text at night.</Typography> : null}
        <Box sx={{ display: 'grid', gap: 1.25, p: 2, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}` }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>Your preparation, step by step ({progress?.prepDone?.length ?? 0} of {prepStepsOf(order.type, booked.start).length})</Typography>
          {prepStepsOf(order.type, booked.start).map((prepStep) => {
            const ticked = progress?.prepDone?.includes(prepStep.id);
            return (
              <Box key={prepStep.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.secondary }}>{dayjs(prepStep.at).format(`ddd, ${DATE_FORMAT}, ${TIME_FORMAT}`)}</Typography>
                  <Typography sx={{ fontSize: 15, color: palette.text.primary }}>{prepStep.text}</Typography>
                </Box>
                <CustomButton size="md" variant={ticked ? 'primary' : 'outline'} aria-pressed={Boolean(ticked)} disabled={ticked} onClick={() => run.record(order, { prepDone: [...(progress?.prepDone ?? []), prepStep.id] }, `The patient ticked the prep step "${prepStep.text}"`)}>{ticked ? 'Done ✓' : 'Done'}</CustomButton>
              </Box>
            );
          })}
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Open this link again to tick each step when you do it. Sample steps and times. The clinic supplies the final ones.</Typography>
        </Box>
        {order.followUp && followUp ? (
          <Box sx={{ display: 'grid', gap: 1, p: 2, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}` }}>
            <Typography component="h2" sx={{ fontSize: 16, fontWeight: 700 }}>Your {order.followUp.type.toLowerCase()} afterwards</Typography>
            {progress?.followUp === 'call' ? <Typography sx={textSx}>You will arrange it later. We will call you after the procedure, or call {phone}.</Typography> : progress?.followUp ? (
              <Typography role="status" sx={{ fontSize: 15, fontWeight: 600, color: palette.positive['70'] }}>Booked: {dayjs(progress.followUp).format(`dddd, ${DATE_FORMAT}, ${TIME_FORMAT}`)}, {order.followUp.place}.</Typography>
            ) : (
              <>
                <Typography sx={textSx}>{order.provider} wants to see you {order.followUp.days} days after the procedure, to go through the results. We can book it now:</Typography>
                <Typography sx={{ fontSize: 16, fontWeight: 700, color: palette.text.primary }}>{dayjs(followUp).format(`dddd, ${DATE_FORMAT}, ${TIME_FORMAT}`)}, {order.followUp.place}</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  <CustomButton size="md" onClick={() => run.record(order, { followUp }, `The patient took the ${order.followUp!.type.toLowerCase()} offered with the procedure. The agent booked it`)}>Book this visit too</CustomButton>
                  <CustomButton size="md" variant="outline" onClick={() => run.record(order, { followUp: 'call' }, `The patient will arrange the ${order.followUp!.type.toLowerCase()} later. The agent opened a task for the front desk`)}>I will arrange it later</CustomButton>
                </Box>
              </>
            )}
          </Box>
        ) : null}
        {questions}
        <Typography sx={textSx}>Need to change it? Call {phone}.</Typography>
      </>
    );
  } else if (asked) {
    body = <Head title="We will call you">Someone from the clinic will call to find a time that suits you. You can also call {phone}.</Head>;
  } else {
    body = (
      <>
        <Head title={`Hello, ${order.name.split(' ')[0]}`}>{office ? 'You are picking at the clinic, so no link was sent to your phone. ' : ''}Pick a time for your {PROCEDURES[order.type].plain} with {order.provider}.{new Set(times.map(({ place }) => place)).size > 1 ? ' The times are at two places, so please check where each one is.' : ''}</Head>
        <Box sx={{ p: 2, borderRadius: '10px', backgroundColor: palette.primary['00'] }}>
          <Typography sx={{ fontSize: 15, lineHeight: 1.5, color: palette.text.primary }}><strong>Pre-procedure fee: {fee}.</strong> You pay it on this page after you pick a time.</Typography>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Sample amount. The practice sets the fee for each procedure.</Typography>
        </Box>
        {justGone ? <Typography role="alert" sx={alertSx}>Sorry, that time has just gone. {times.length ? 'These are still free.' : 'No other time is left, so we will call you.'}</Typography> : null}
        {times.map((slot) => (
          <Box key={slot.id} component="button" type="button" sx={timeSx} onClick={() => { setJustGone(false); setPicked(slot); }}>
            <strong>{dayjs(slot.start).format(`dddd, ${DATE_FORMAT}`)}</strong><br />{dayjs(slot.start).format(TIME_FORMAT)}<br /><Box component="span" sx={{ fontSize: 14, color: palette.text.secondary }}>{slot.place}</Box>
          </Box>
        ))}
        <CustomButton variant="outline" onClick={() => run.record(order, { stopped: `None of the times suited the patient. Call ${order.phone}.` }, 'The patient asked for other times. The agent asked the front desk to call')}>None of these work for me</CustomButton>
        {questions}
      </>
    );
  }

  return (
    // Its own scroll box, since the window never scrolls (index.css). On paper it is as tall as its content.
    <Box sx={{ height: '100dvh', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2.5, px: 2, py: { xs: 2, sm: 5 }, backgroundColor: palette.neutral['05'], '@media print': { height: 'auto', overflow: 'visible' } }}>
      <Box component="img" src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" sx={{ height: 30 }} />
      <Box component="main" sx={cardSx}>{body}</Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '8px 16px', fontSize: 13, '& a, & button': { p: 0, border: 0, background: 'none', font: 'inherit', fontWeight: 600, color: palette.primary.main, cursor: 'pointer', textDecoration: 'underline' } }}>
        <Box sx={{ flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
        <span>For the demo:</span>
        {order && live && !known ? <button type="button" onClick={() => reset({ dob: order.dob })}>Fill in the birth date</button> : null}
        {known && live && !picked && !booked && times.length > 1 ? <button type="button" aria-pressed={race} onClick={() => setRace(!race)}>{race ? 'Someone else will take the time you pick. Undo' : 'Someone else takes the time I pick'}</button> : null}
        {paying ? <button type="button" onClick={() => { setPaying(false); setRefused(true); }}>The bank refuses the card</button> : null}
        <Link to={order ? `/schedule/procedures?order=${order.id}` : '/schedule/procedures'}>Staff view</Link>
      </Box>
    </Box>
  );
}
