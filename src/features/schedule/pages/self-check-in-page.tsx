import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { CustomButton, CustomLabel, MaterialSymbol } from '../../../components/common';
import { RHFDatePicker, RHFInput } from '../../../components/common/rhf-wrappers';
import SignaturePad from '../../../components/common/signature-pad/signature-pad';
import dayjs from '../../../lib/dayjs';
import { required, requiredDob } from '../../../lib/field-schemas';
import { TIME_FORMAT } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import AgentWorking from '../../referrals/components/agent-working';
import { TonePill } from '../../referrals/components/referral-badges';
import { useAiAgents } from '../../settings/hooks/use-ai-agents';
import { CLINIC_PHONE } from '../data/procedure-orders-data';
import { CARD_READER, FORMS, HERE_FROM, INTAKE_FORMS, TABLET_AT, type CheckInVisit } from '../data/self-check-in-data';
import { amountDue, CHECK_INS, findVisit, hereLock, itemsOf, MAX_TRIES, useSelfCheckIn, type ItemId, type Progress } from '../hooks/use-self-check-in';

const identitySchema = z.object({ last: required('Last Name'), dob: requiredDob(), phone4: z.string().regex(/^\d{4}$/, 'Enter the last 4 digits') });
type IdentityValues = z.infer<typeof identitySchema>;

type Step = 'welcome' | 'who' | 'looking' | 'confirm' | 'items' | 'id' | 'card' | 'card2' | 'forms' | 'intake' | 'copay' | 'paying' | 'done' | 'desk';
/** The step each item of the link's list opens. */
const ITEM_STEP: Record<ItemId, Step> = { id: 'id', card: 'card', card2: 'card2', forms: 'forms', intake: 'intake', pay: 'copay' };
/** The dot a step that is not on the path lights up. */
const DOT: Partial<Record<Step, Step>> = { looking: 'who', paying: 'copay', card2: 'card', intake: 'forms' };
/** The dots at the top: the steps a patient does. */
const PATH: Step[] = ['who', 'confirm', 'id', 'card', 'forms', 'copay', 'done'];

/** A tablet left alone clears itself, so the next person never sees the last one's details. */
const IDLE_MS = 90_000;
const DONE_MS = 25_000;

const cardSx = {
  width: '100%', maxWidth: 620, display: 'flex', flexDirection: 'column', gap: 2.5, p: { xs: 3, sm: 5 }, borderRadius: '20px',
  backgroundColor: palette.common.white, border: `1px solid ${palette.neutral['10']}`,
};
const headSx = { fontSize: { xs: 24, sm: 30 }, fontWeight: 700, lineHeight: 1.25, color: palette.text.primary };
const textSx = { fontSize: { xs: 16, sm: 18 }, lineHeight: 1.55, color: palette.text.secondary };
const bigSx = { minHeight: 56, fontSize: 18, width: '100%' };

function Head({ title, children }: { title: string; children?: ReactNode }) {
  return <div><Typography component="h1" sx={headSx}>{title}</Typography>{children ? <Typography sx={[textSx, { mt: 1 }] as never}>{children}</Typography> : null}</div>;
}

/** One photo: the ID, or one side of the insurance card. No camera is used: the picture is a sample. */
function CardPhoto({ side, onTaken }: { side: string; onTaken: () => void }) {
  const [state, setState] = useState<'empty' | 'reading' | 'taken'>('empty');
  const finished = useEffectEvent(() => { setState('taken'); onTaken(); });
  useEffect(() => {
    if (state !== 'reading') return;
    const timer = setTimeout(() => finished(), 1100);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <Box
      component="button"
      type="button"
      disabled={state !== 'empty'}
      onClick={() => setState('reading')}
      sx={{
        flex: '1 1 200px', aspectRatio: '1.6', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 1, borderRadius: '14px', font: 'inherit', fontSize: 16, fontWeight: 600, cursor: 'pointer',
        color: state === 'taken' ? palette.positive['70'] : palette.primary.main, backgroundColor: state === 'taken' ? palette.positive['01'] : palette.primary['00'],
        border: `2px ${state === 'empty' ? 'dashed' : 'solid'} ${state === 'taken' ? palette.positive['70'] : palette.primary.main}`,
      }}
    >
      {state === 'taken' ? <MaterialSymbol name="check_circle" size={28} /> : null}
      <span aria-live="polite">{{ empty: `Take a photo of the ${side}`, reading: 'Checking the photo…', taken: `The ${side} is clear` }[state]}</span>
    </Box>
  );
}

/**
 * Check in by yourself: the lobby tablet, or the same steps at home (`?from=link`). A design on the dummy data only: no
 * camera, card reader or message is used, and the route does not exist on the real API.
 */
export default function SelfCheckInPage() {
  const [params, setParams] = useSearchParams();
  const from = params.get('from') === 'link' ? 'link' : 'tablet';
  const run = useSelfCheckIn();
  const [step, setStep] = useState<Step>('welcome');
  const [visit, setVisit] = useState<CheckInVisit>();
  const [tries, setTries] = useState(0);
  const [missed, setMissed] = useState(false);
  const [changed, setChanged] = useState(false);
  const [photos, setPhotos] = useState(0);
  const [photos2, setPhotos2] = useState(0);
  const [intakeAt, setIntakeAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, 'Yes' | 'No'>>({});
  const [idTaken, setIdTaken] = useState(false);
  const [form, setForm] = useState(0);
  const [refused, setRefused] = useState(false);
  // Finished at home a moment ago: "I am here" is for the day of the visit, when the link is opened again.
  const [justDone, setJustDone] = useState(false);
  // This demo's switch: act as if it is 30 minutes before the visit.
  const [nearVisit, setNearVisit] = useState(false);
  const { control, handleSubmit, reset, getValues } = useForm<IdentityValues>({ resolver: zodResolver(identitySchema), defaultValues: { last: '', dob: '', phone4: '' } });
  const progress = visit && run.progressOf(visit);
  const tooEarly = visit && !nearVisit ? hereLock(visit.time) : '';
  // The tablet takes a card only through its reader. While the reader does not answer, the desk takes the payment.
  const { down } = useAiAgents();
  const noReader = from === 'tablet' && down['check-in']?.name === CARD_READER;
  // From the estimate staff approved. No amount without one, or once the card on file is no longer the patient's.
  const due = visit && amountDue(visit, { card: changed ? 'new' : undefined });

  const restart = () => {
    setStep('welcome'); setVisit(undefined); setMissed(false); setChanged(false); setPhotos(0); setPhotos2(0); setIntakeAt(0); setAnswers({}); setIdTaken(false); setForm(0); setRefused(false); setJustDone(false);
    reset({ last: '', dob: '', phone4: '' });
  };
  // Only a pause gives the tablet to someone new. "Start over" keeps counting, or it would undo the limit.
  const idle = useEffectEvent(() => { restart(); setTries(0); });
  useEffect(() => {
    if (from === 'link' || (step === 'welcome' && !tries)) return;
    let timer = 0;
    const wait = () => { window.clearTimeout(timer); timer = window.setTimeout(() => idle(), step === 'done' || step === 'desk' ? DONE_MS : IDLE_MS); };
    wait();
    const events = ['pointerdown', 'keydown'] as const;
    events.forEach((event) => window.addEventListener(event, wait));
    return () => { window.clearTimeout(timer); events.forEach((event) => window.removeEventListener(event, wait)); };
  }, [step, from, tries]);

  const record = (change: Progress, text: string) => { if (visit) run.record(visit, change, text); };
  // The tablet walks through the steps in order. The link shows a list, so a patient can do one item and come back.
  const listed = from === 'link';
  const after = (next: Step): Step => (listed ? 'items' : next);
  const items = visit && progress ? itemsOf(visit, progress, changed || progress.card === 'new') : [];
  const place = from === 'link' ? 'at home' : 'on the tablet';

  /** After the search: one visit, or the same answer whatever was wrong. */
  const looked = () => {
    const { last, dob, phone4 } = getValues();
    const found = findVisit({ last, dob: dayjs(dob).format('YYYY-MM-DD'), phone4 }, from);
    if (!found) {
      setTries(tries + 1);
      setMissed(true);
      if (tries + 1 >= MAX_TRIES) { if (from === 'tablet') run.setStranger(); setStep('desk'); } else setStep('who');
      return;
    }
    setVisit(found);
    setTries(0);
    const before = run.progressOf(found);
    if (before.help && !before.helped) { setStep('desk'); return; }
    if (before.finished) {
      if (from === 'tablet' && !before.arrived) run.record(found, { arrived: true }, 'The patient confirmed on the tablet. Marked Arrived');
      setStep('done');
      return;
    }
    setStep('confirm');
  };
  const stop = (help: string) => {
    record({ from, help }, `${help} The agent stopped and asked the front desk to help`);
    setStep('desk');
  };
  /** On the link the payment is one item of the list: it is kept, and the patient finishes from the list. */
  const pay = (copay: 'paid' | 'desk') => {
    if (!listed) { finish(copay); return; }
    record({ from, copay }, copay === 'paid' ? `The patient paid ${due}` : 'The patient chose to pay at the desk');
    setStep('items');
  };
  const finish = (copay: 'paid' | 'desk') => {
    const how = `${copay === 'paid' ? `paid ${due}` : changed ? 'has a new card, so the copay waits for the desk,' : due ? 'chose to pay at the desk' : 'has no approved estimate, so the payment waits for the desk,'} and finished ${place}`;
    setJustDone(from === 'link');
    record({ copay, finished: true, arrived: from === 'tablet' }, `The patient ${how}${from === 'tablet' ? '. Marked Arrived' : ''}`);
    setStep('done');
  };
  const sign = () => {
    const done = FORMS[form];
    record({ from, signed: [...new Set([...(progress?.signed ?? []), done.id])] }, `The patient signed the ${done.name.toLowerCase()}`);
    if (form + 1 < FORMS.length) setForm(form + 1); else setStep(after(visit?.newPatient ? 'intake' : 'copay'));
  };
  /** One new patient form: the answers are kept for the nurse. The agent does not act on them. */
  const fill = () => {
    const done = INTAKE_FORMS[intakeAt];
    const yes = done.questions.filter((question) => answers[question] === 'Yes');
    record(
      { from, intake: [...new Set([...(progress?.intake ?? []), done.id])], intakeYes: [...new Set([...(progress?.intakeYes ?? []), ...yes])] },
      `The patient filled in ${done.name.toLowerCase()}${yes.length ? `, with ${yes.length} Yes for the nurse to read` : ''}`,
    );
    if (intakeAt + 1 < INTAKE_FORMS.length) setIntakeAt(intakeAt + 1); else setStep(after('copay'));
  };
  const sample = CHECK_INS.find(({ id }) => id === 'george');
  const at = PATH.indexOf(DOT[step] ?? step);

  return (
    // Its own scroll box, since the window never scrolls (index.css). On paper it is as tall as its content.
    <Box sx={{ height: '100dvh', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, px: 2, py: { xs: 2, sm: 4 }, backgroundColor: palette.neutral['05'], '@media print': { height: 'auto', overflow: 'visible' } }}>
      <Box sx={{ width: '100%', maxWidth: 620, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box component="img" src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" sx={{ height: 30 }} />
        {step !== 'welcome' ? <CustomButton variant="outline" size="md" onClick={restart}>Start over</CustomButton> : null}
      </Box>
      {at >= 0 && !listed ? (
        <Box role="img" aria-label={`Step ${at + 1} of ${PATH.length}`} sx={{ width: '100%', maxWidth: 620, display: 'flex', gap: 1 }}>
          {PATH.map((name, i) => <Box key={name} sx={{ height: 6, flex: 1, borderRadius: 3, backgroundColor: i <= at ? palette.primary.main : palette.neutral['20'] }} />)}
        </Box>
      ) : null}

      <Box component="main" sx={cardSx}>
        {step === 'welcome' ? (
          <>
            <Head title={from === 'link' ? 'Check in before you arrive' : 'Welcome. Check in here'}>
              {from === 'link' ? 'It takes a few minutes. Have your photo ID and insurance card ready.' : `${TABLET_AT}. It takes a few minutes. Have your photo ID and insurance card ready.`}
            </Head>
            <CustomButton sx={bigSx} onClick={() => setStep('who')}>Start</CustomButton>
            <Typography sx={[textSx, { fontSize: 15 }] as never}>{from === 'link' ? 'You can also check in on the tablet when you arrive.' : 'Prefer to talk to someone? The front desk is happy to help.'}</Typography>
          </>
        ) : null}

        {step === 'who' ? (
          <Box component="form" noValidate onSubmit={handleSubmit(() => { setMissed(false); setStep('looking'); })} sx={{ display: 'grid', gap: 2 }}>
            <Head title="Who is checking in?">We use this to find your visit today.</Head>
            {missed ? <Typography role="alert" sx={{ p: '12px 14px', borderRadius: '10px', fontSize: 16, backgroundColor: palette.warning.bannerBackground, color: palette.warning['70'] }}>We could not find a visit with these details. Please check them, or see the front desk.</Typography> : null}
            <Box><CustomLabel label="Last Name" isRequired /><RHFInput<IdentityValues> name="last" control={control} placeholder="Enter last name" bgWhite /></Box>
            <Box><CustomLabel label="Date of Birth" isRequired /><RHFDatePicker<IdentityValues> name="dob" control={control} maxDate={dayjs()} /></Box>
            <Box><CustomLabel label="Last 4 digits of your phone" isRequired /><RHFInput<IdentityValues> name="phone4" control={control} placeholder="0000" bgWhite /></Box>
            <CustomButton type="submit" sx={bigSx}>Find my visit</CustomButton>
          </Box>
        ) : null}

        {step === 'looking' ? <AgentWorking title="Finding your visit" steps={["Looking at today's visits"]} pace={1200} onDone={looked} /> : null}

        {step === 'confirm' && visit ? (
          <>
            <Head title={`Hello, ${visit.first}`}>Your {visit.type.toLowerCase()} is today at {dayjs(`2000-01-01T${visit.time}`).format(TIME_FORMAT)}, {visit.location}.</Head>
            <Typography sx={textSx}>Do you still have the same insurance?</Typography>
            <CustomButton sx={bigSx} onClick={() => { setChanged(false); setStep(after('id')); }}>Yes, the same</CustomButton>
            <CustomButton variant="outline" sx={bigSx} onClick={() => { setChanged(true); setStep(after('id')); }}>No, it changed</CustomButton>
          </>
        ) : null}

        {step === 'items' && visit ? (
          <>
            <Head title="Before your visit">Do these in any order. You can stop and open the link again later: what you finished is kept.</Head>
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.5 }}>
              {items.map((item) => (
                <Box component="li" key={item.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: '14px 16px', borderRadius: '12px', border: `1px solid ${palette.neutral['20']}` }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 17, fontWeight: 600, color: palette.text.primary }}>{item.name}</Typography>
                    <Typography sx={{ fontSize: 15, color: item.done ? palette.positive['70'] : palette.text.secondary }}>{item.state}</Typography>
                  </Box>
                  {item.done
                    ? <CheckIcon aria-hidden sx={{ color: palette.positive['70'] }} />
                    : <CustomButton size="md" onClick={() => { if (item.id === 'forms') setForm(Math.min(progress?.signed?.length ?? 0, FORMS.length - 1)); if (item.id === 'intake') setIntakeAt(Math.min(progress?.intake?.length ?? 0, INTAKE_FORMS.length - 1)); setStep(ITEM_STEP[item.id]); }}>{item.id === 'pay' ? 'Pay' : 'Start'}</CustomButton>}
                </Box>
              ))}
            </Box>
            <CustomButton sx={bigSx} disabled={items.some(({ done }) => !done)} onClick={() => finish(progress?.copay ?? 'desk')}>Finish check-in</CustomButton>
          </>
        ) : null}

        {step === 'id' ? (
          <>
            <Head title="Your photo ID">Take a photo of your driver's license or another photo ID. Our staff compare it with your record.</Head>
            <Box sx={{ display: 'flex' }}><CardPhoto side="photo ID" onTaken={() => setIdTaken(true)} /></Box>
            <CustomButton sx={bigSx} disabled={!idTaken} onClick={() => { record({ from, photoId: true }, 'The patient photographed a photo ID'); setStep(after('card')); }}>Continue</CustomButton>
            <CustomButton variant="outline" sx={bigSx} onClick={() => stop('The patient does not have a photo ID.')}>I do not have my ID</CustomButton>
          </>
        ) : null}

        {step === 'card' ? (
          <>
            <Head title="Your insurance card">{changed ? 'Take a photo of the new card. Our staff check it before anything changes.' : 'Take a photo of both sides.'}</Head>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              <CardPhoto side="front" onTaken={() => setPhotos((count) => count + 1)} />
              <CardPhoto side="back" onTaken={() => setPhotos((count) => count + 1)} />
            </Box>
            <CustomButton sx={bigSx} disabled={photos < 2} onClick={() => { record({ from, card: changed ? 'new' : 'same' }, changed ? 'The patient photographed a new insurance card' : 'The patient photographed the insurance card'); setStep(after(visit?.secondPlan ? 'card2' : 'forms')); }}>Continue</CustomButton>
            <CustomButton variant="outline" sx={bigSx} onClick={() => stop('The patient does not have the insurance card.')}>I do not have my card</CustomButton>
          </>
        ) : null}

        {step === 'card2' && visit ? (
          <>
            <Head title="Your second insurance card">We also have {visit.secondPlan} on file for you. Take a photo of both sides of that card.</Head>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              <CardPhoto side="front" onTaken={() => setPhotos2((count) => count + 1)} />
              <CardPhoto side="back" onTaken={() => setPhotos2((count) => count + 1)} />
            </Box>
            <CustomButton sx={bigSx} disabled={photos2 < 2} onClick={() => { record({ from, card2: true }, 'The patient photographed the second insurance card'); setStep(after('forms')); }}>Continue</CustomButton>
            <CustomButton variant="outline" sx={bigSx} onClick={() => stop('The patient does not have the second insurance card.')}>I do not have this card</CustomButton>
          </>
        ) : null}

        {step === 'intake' ? (
          <>
            <Head title={INTAKE_FORMS[intakeAt].name}>This is your first visit with us. A nurse reads your answers before the visit. (Sample questions. The clinic supplies the final forms.)</Head>
            {INTAKE_FORMS[intakeAt].questions.map((question) => (
              <Box key={question} role="group" aria-label={question}>
                <Typography sx={{ mb: 1, fontSize: 17, fontWeight: 600, color: palette.text.primary }}>{question}</Typography>
                <Box sx={{ display: 'flex', gap: 1.5 }}>
                  {(['Yes', 'No'] as const).map((answer) => (
                    <CustomButton key={answer} variant={answers[question] === answer ? 'primary' : 'outline'} size="md" aria-pressed={answers[question] === answer} onClick={() => setAnswers({ ...answers, [question]: answer })}>{answer}</CustomButton>
                  ))}
                </Box>
              </Box>
            ))}
            <CustomButton sx={bigSx} disabled={INTAKE_FORMS[intakeAt].questions.some((question) => !answers[question])} onClick={fill}>Save and continue</CustomButton>
            <CustomButton variant="outline" sx={bigSx} onClick={() => stop(`The patient has a question about the ${INTAKE_FORMS[intakeAt].name.toLowerCase()} form.`)}>I have a question first</CustomButton>
          </>
        ) : null}

        {step === 'forms' ? (
          <>
            <Head title={FORMS[form].name}>{FORMS[form].text}</Head>
            <Box>
              <Typography sx={{ mb: 1, fontSize: 15, fontWeight: 600, color: palette.text.primary }}>Sign with your finger</Typography>
              <SignaturePad key={FORMS[form].id} height={170} onDone={sign} />
            </Box>
            <CustomButton variant="outline" sx={bigSx} onClick={() => stop(`The patient did not sign the ${FORMS[form].name.toLowerCase()}.`)}>I have a question first</CustomButton>
          </>
        ) : null}

        {step === 'copay' && changed ? (
          <>
            <Head title="We will confirm your copay at the desk">Your insurance changed, so our staff check the new card first. There is nothing to pay now.</Head>
            <CustomButton sx={bigSx} onClick={() => finish('desk')}>Continue</CustomButton>
          </>
        ) : null}

        {step === 'copay' && !changed && !due ? (
          <>
            <Head title="We will confirm your amount at the desk">Our staff have not approved an estimate for this visit yet. There is nothing to pay now.</Head>
            <CustomButton sx={bigSx} onClick={() => finish('desk')}>Continue</CustomButton>
          </>
        ) : null}

        {step === 'copay' && due ? (
          <>
            <Head title={`Your amount due today is ${due}`}>This is from the estimate our staff approved for this visit. {noReader ? 'The card reader is not working right now, so please pay at the front desk.' : 'You can pay now, or at the front desk.'}</Head>
            {refused ? <Typography role="alert" sx={{ p: '12px 14px', borderRadius: '10px', fontSize: 16, backgroundColor: palette.warning.bannerBackground, color: palette.warning['70'] }}>Your card was not accepted, and nothing was charged. Try again, or pay at the front desk.</Typography> : null}
            {noReader ? null : <CustomButton sx={bigSx} onClick={() => { setRefused(false); setStep('paying'); }}>{from === 'link' ? 'Pay now' : 'Pay with the card reader'}</CustomButton>}
            <CustomButton variant={noReader ? 'primary' : 'outline'} sx={bigSx} onClick={() => pay('desk')}>Pay at the front desk</CustomButton>
          </>
        ) : null}

        {step === 'paying' ? <AgentWorking title={from === 'link' ? 'Taking the payment' : 'Tap your card on the reader'} steps={['Waiting for the card', 'Asking the bank', 'Saving the receipt']} pace={1000} onDone={() => pay('paid')} /> : null}

        {step === 'done' && visit ? (
          <Box role="status" sx={{ display: 'grid', justifyItems: 'center', gap: 2, textAlign: 'center' }}>
            <CheckIcon sx={{ fontSize: 64, color: palette.positive['70'] }} />
            <Head title={progress?.arrived ? 'You are checked in' : progress?.here ? 'We told the front desk you are here' : 'You are ready for your visit'}>
              {progress?.here && !progress.arrived ? `Thank you, ${visit.first}. Please take a seat in the waiting room. A staff member checks you in when they see you. If nobody calls you in 10 minutes, come to the front desk.` : progress?.arrived
                ? `Please take a seat, ${visit.first}. ${visit.procedure ? 'A nurse will call you, and your doctor will go through the procedure and its consent form with you.' : 'We will call you soon.'}`
                : `Thank you, ${visit.first}. When you arrive, ${justDone ? 'open this link again and tap' : 'tap'} "I am here".${visit.procedure ? ' Please bring the person who will drive you home.' : ''}`}
            </Head>
            {progress?.arrived || progress?.here || justDone ? null : (
              <Box sx={{ width: '100%', display: 'grid', gap: 1 }}>
                <CustomButton sx={bigSx} disabled={Boolean(tooEarly)} onClick={() => record({ here: true }, 'The patient tapped "I am here" on the link. Not marked Arrived: the front desk has to see them')}>I am here</CustomButton>
                {tooEarly ? <Typography sx={{ fontSize: 15, color: palette.text.secondary }}>{tooEarly}</Typography> : null}
              </Box>
            )}
          </Box>
        ) : null}

        {step === 'desk' ? (
          <Head title={from === 'link' ? 'We will finish this together' : 'Please see the front desk'}>{from === 'link' ? `Please see the front desk when you arrive, or call the clinic on ${CLINIC_PHONE}.` : 'Someone there will finish this with you.'}</Head>
        ) : null}
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '8px 16px', fontSize: 13, '& a, & button': { p: 0, border: 0, background: 'none', font: 'inherit', fontWeight: 600, color: palette.primary.main, cursor: 'pointer', textDecoration: 'underline' } }}>
        <Box sx={{ flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
        <span>For the demo:</span>
        {step === 'who' && sample ? (
          <button
            type="button"
            onClick={() => {
              // His link was held back by the message check. Opening it here means the desk fixed the field and sent it.
              if (from === 'link' && run.progressOf(sample).unsent) run.record(sample, { unsent: undefined }, 'The front desk fixed the empty field and the agent sent the link');
              reset({ last: sample.last, dob: sample.dob, phone4: sample.phone.slice(-4) });
            }}
          >
            Fill in {sample.first} {sample.last}{from === 'link' && run.progressOf(sample).unsent ? ' (the desk has sent his link)' : ''}
          </button>
        ) : null}
        {tooEarly && step === 'done' && !justDone ? <button type="button" onClick={() => setNearVisit(true)}>It is {HERE_FROM} minutes before the visit</button> : null}
        {step === 'id' ? <button type="button" onClick={() => stop('The photo of the ID could not be read.')}>The photo cannot be read</button> : null}
        {step === 'card' ? <button type="button" onClick={() => stop('The photo of the insurance card could not be read.')}>The photo cannot be read</button> : null}
        {step === 'paying' ? <button type="button" onClick={() => { setRefused(true); setStep('copay'); }}>The bank refuses the card</button> : null}
        {step === 'welcome' ? <button type="button" onClick={() => setParams(from === 'link' ? {} : { from: 'link' })}>{from === 'link' ? 'See the lobby tablet' : 'See the link the patient gets at home'}</button> : null}
        <Link to="/schedule/self-check-in">Staff view</Link>
      </Box>
    </Box>
  );
}
