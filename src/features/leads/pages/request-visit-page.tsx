import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { CustomButton, CustomInput, CustomLabel } from '../../../components/common';
import { RHFDatePicker, RHFInput } from '../../../components/common/rhf-wrappers';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import dayjs from '../../../lib/dayjs';
import { optionalDob, optionalEmail, required, requiredPhone } from '../../../lib/field-schemas';
import { useLeadsRegisterCreate } from '../../../sdk/leads';
import { palette } from '../../../theme/palette';
import AgentWorking from '../../referrals/components/agent-working';
import { TonePill } from '../../referrals/components/referral-badges';
import { CLINIC, EMERGENCY_SIGNS, HOLD, officeFor, openTimes, PICKED, PLANS, PROMPT_SIGNS, shownTime, VISIT_TYPES, WANTS, YES_NO, type Answers } from '../data/screening-data';
import { codeLock, offersTimes, useScreening } from '../hooks/use-screening';
import { doneCheckSx, doneSx, nameRowSx, registerCardSx, registerHeadingSx, registerPageSx, registerSubtitleSx } from './lead-register-page-styles';

const whoSchema = z.object({ firstName: required('First Name'), lastName: required('Last Name'), phone: requiredPhone() });
type Who = z.infer<typeof whoSchema>;
const moreSchema = z.object({ dob: optionalDob(), email: optionalEmail('Email Address') });
type More = z.infer<typeof moreSchema>;

type Step = 'start' | 'who' | 'emergency' | 'questions' | 'sending' | 'when' | 'code' | 'done' | 'call' | 'blocked';

const choiceSx = (on: boolean) => ({
  width: '100%', display: 'block', textAlign: 'left', p: '12px 14px', borderRadius: '10px', cursor: 'pointer', font: 'inherit', fontSize: 14,
  color: palette.text.primary, backgroundColor: on ? palette.primary['00'] : palette.common.white,
  border: `1px solid ${on ? palette.primary.main : palette.neutral['20']}`,
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: 2 },
});
const stackSx = { display: 'flex', flexDirection: 'column', gap: 2 };
const NO_TIME = 'None of these work. Call me';
const listSx = { m: 0, pl: 2.5, fontSize: 14, lineHeight: 1.7, color: palette.text.primary };

/** One question with its answers as large buttons; `many` lets several be on. */
function Choices({ label, options, value, onPick }: { label: ReactNode; options: readonly string[]; value: string[]; onPick: (option: string) => void }) {
  return (
    <Box role="group" aria-label={typeof label === 'string' ? label : undefined} sx={{ display: 'grid', gap: 1 }}>
      <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>{label}</Typography>
      {options.map((option) => (
        <Box key={option} component="button" type="button" aria-pressed={value.includes(option)} sx={choiceSx(value.includes(option))} onClick={() => onPick(option)}>{option}</Box>
      ))}
    </Box>
  );
}

/**
 * "Request a visit": the page a phone opens from the QR card or a referring office's link. The Referral Screening
 * Agent asks the first questions and saves a lead; it books nothing and gives no medical advice. For an office visit
 * with no warning answer the patient may pick an open time, which is held until staff confirm it. A design on the dummy
 * data only: the route does not exist on the real API.
 */
export default function RequestVisitPage() {
  const [params] = useSearchParams();
  const { save } = useScreening();
  const register = useLeadsRegisterCreate();
  const queryClient = useQueryClient();
  const { showError, snackbar } = useSnackbar();
  const [step, setStep] = useState<Step>('start');
  const [visit, setVisit] = useState('');
  const [received] = useState(() => dayjs().toISOString());
  const [who, setWho] = useState<Who>();
  const [answers, setAnswers] = useState<Answers>({});
  const [wants, setWants] = useState(WANTS[0]);
  // Open times, for an office visit with no warning answer. '' is "none of these work": the clinic calls, as before.
  const [times] = useState(() => openTimes());
  const [picked, setPicked] = useState(times[0]);
  const canPick = offersTimes({ visit, answers });
  // A time is held only for a phone that proved it is the patient's: the last step waits here for the texted code.
  const [more, setMore] = useState<More>();
  const [code, setCode] = useState('');
  const [tried, setTried] = useState(false);
  const whoForm = useForm<Who>({ resolver: zodResolver(whoSchema), defaultValues: { firstName: '', lastName: '', phone: '' } });
  const moreForm = useForm<More>({ resolver: zodResolver(moreSchema), defaultValues: { dob: '', email: '' } });

  /** Saves the lead as it stands, so a page closed half way still leaves someone to call. */
  const office = officeFor(params.get('o'), params.get('from'));
  const store = (person: Who, next: Answers, more: Partial<More> & { wants?: string; picked?: string } = {}) => {
    const dob = more.dob ? dayjs(more.dob).format('YYYY-MM-DD') : '';
    const email = more.email ?? '';
    save({
      phone: person.phone, first: person.firstName, last: person.lastName, dob, email, received, visit, answers: next, wants: more.wants, picked: more.picked,
      source: office.source, office: office.name,
    });
    return register
      .mutateAsync({ data: { first_name: person.firstName, last_name: person.lastName, dob, phone: person.phone, email } })
      .then(() => queryClient.invalidateQueries())
      .catch((error) => showError(describeApiError(error, 'Could not save your request. Please call us.')));
  };

  const held = canPick ? picked : '';

  const answer = (next: Answers, to: Step) => {
    setAnswers(next);
    if (who) void store(who, next);
    setStep(to);
  };
  const pick = (change: Partial<Answers>) => setAnswers((before) => ({ ...before, ...change }));
  const flip = (sign: string) => setAnswers((before) => {
    const signs = before.signs ?? [];
    return { ...before, signs: signs.includes(sign) ? signs.filter((s) => s !== sign) : [...signs, sign] };
  });
  const call = <Box component="a" href={`tel:${CLINIC.phone.replace(/\D/g, '')}`} sx={{ fontWeight: 700, color: palette.primary.main }}>{CLINIC.phone}</Box>;
  const answeredAll = answers.colonoscopy && answers.thinner && answers.plan;

  return (
    <Box sx={registerPageSx}>
      <Box component="main" sx={registerCardSx}>
        {step === 'start' ? (
          <>
            <Typography component="h1" sx={registerHeadingSx}>Request a visit</Typography>
            <Typography sx={registerSubtitleSx}>{CLINIC.name} · {CLINIC.provider}<br />Questions? Call {call}</Typography>
            {VISIT_TYPES.map(({ label, hint }) => (
              <Box key={label} component="button" type="button" sx={choiceSx(false)} onClick={() => { setVisit(label); setStep('who'); }}>
                <Box component="span" sx={{ display: 'block', fontSize: 16, fontWeight: 600 }}>{label}</Box>
                <Box component="span" sx={{ color: palette.text.secondary }}>{hint}</Box>
              </Box>
            ))}
            <Typography sx={{ fontSize: 12, lineHeight: 1.5, color: palette.text.secondary }}>
              This is a request, not a booked visit. In an emergency call 911. Referring offices: please let the patient fill this in.
            </Typography>
            <Typography sx={{ fontSize: 12, lineHeight: 1.5, color: palette.text.secondary }}>
              Keep this page handy: on iPhone tap Share, then Add to Home Screen. On Android tap the menu, then Add to Home screen.
            </Typography>
          </>
        ) : null}

        {step === 'who' ? (
          <Box component="form" noValidate sx={stackSx} onSubmit={whoForm.handleSubmit((values) => { setWho(values); void store(values, {}); setStep('emergency'); })}>
            <Typography component="h1" sx={registerHeadingSx}>Who is the visit for?</Typography>
            <Typography sx={registerSubtitleSx}>{visit}. We ask for a name and phone first, so we can always call you back.</Typography>
            <Box sx={nameRowSx}>
              <Box><CustomLabel label="First Name" isRequired /><RHFInput<Who> name="firstName" control={whoForm.control} placeholder="Enter first name" bgWhite /></Box>
              <Box><CustomLabel label="Last Name" isRequired /><RHFInput<Who> name="lastName" control={whoForm.control} placeholder="Enter last name" bgWhite /></Box>
            </Box>
            <Box><CustomLabel label="Phone Number" isRequired /><RHFInput<Who> name="phone" control={whoForm.control} placeholder="(701) 555-1234" phone bgWhite /></Box>
            <CustomButton type="submit">Continue</CustomButton>
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>By continuing you agree that the clinic may call or text you about this request.</Typography>
          </Box>
        ) : null}

        {step === 'emergency' ? (
          <>
            <Typography component="h1" sx={registerHeadingSx}>Do you have any of these right now?</Typography>
            <Box component="ul" sx={listSx}>{EMERGENCY_SIGNS.map((sign) => <li key={sign}>{sign}</li>)}</Box>
            <Box component="button" type="button" sx={choiceSx(false)} onClick={() => answer({ emergency: true }, 'call')}>Yes, at least one</Box>
            <Box component="button" type="button" sx={choiceSx(false)} onClick={() => answer({ emergency: false }, 'questions')}>No, none of these</Box>
          </>
        ) : null}

        {step === 'blocked' ? (
          <Box role="alert" sx={stackSx}>
            <Typography component="h1" sx={registerHeadingSx}>Please call us instead</Typography>
            <Typography sx={{ fontSize: 15, lineHeight: 1.6, color: palette.text.primary }}>This page has had too many requests from this phone or this device today, so it has stopped taking more. Nothing was saved. Call us on {call} and we will help you.</Typography>
          </Box>
        ) : null}

        {step === 'call' ? (
          <Box role="alert" sx={stackSx}>
            <Typography component="h1" sx={[registerHeadingSx, { color: palette.negative.main }] as never}>Call 911 now</Typography>
            <Typography sx={{ fontSize: 15, lineHeight: 1.6, color: palette.text.primary }}>
              These signs can need care right away. Call 911, or go to the nearest emergency room. You can also call us now on {call}.
            </Typography>
            <Typography sx={{ fontSize: 14, lineHeight: 1.6, color: palette.text.secondary }}>We have saved your name and number, and our team will call you back.</Typography>
          </Box>
        ) : null}

        {step === 'questions' ? (
          <>
            <Typography component="h1" sx={registerHeadingSx}>A few questions</Typography>
            <Choices label="In the last month, have you had any of these? Pick all that fit." options={PROMPT_SIGNS} value={answers.signs ?? []} onPick={flip} />
            <Choices label="Have you had a colonoscopy before?" options={YES_NO} value={[answers.colonoscopy ?? '']} onPick={(colonoscopy) => pick({ colonoscopy })} />
            <Choices label="Do you take a blood thinner?" options={YES_NO} value={[answers.thinner ?? '']} onPick={(thinner) => pick({ thinner })} />
            <Choices label="Your insurance plan" options={PLANS} value={[answers.plan ?? '']} onPick={(plan) => pick({ plan })} />
            <CustomButton disabled={!answeredAll} onClick={() => answer({ ...answers, signs: answers.signs ?? [] }, 'sending')}>Continue</CustomButton>
          </>
        ) : null}

        {step === 'sending' ? <AgentWorking title="Saving your answers" steps={['Saving your answers', 'Checking what else we need']} onDone={() => setStep('when')} /> : null}

        {step === 'when' ? (
          <Box component="form" noValidate sx={stackSx} onSubmit={moreForm.handleSubmit((values) => {
            if (held) { setMore(values); setStep('code'); return; }
            if (who) void store(who, answers, { ...values, wants });
            setStep('done');
          })}>
            <Typography component="h1" sx={registerHeadingSx}>Last step</Typography>
            {canPick ? (
              <Choices
                label={`Pick a time with ${CLINIC.provider}`}
                options={[...times.map(shownTime), NO_TIME]}
                value={[picked ? shownTime(picked) : NO_TIME]}
                onPick={(option) => setPicked(times.find((time) => shownTime(time) === option) ?? '')}
              />
            ) : null}
            {held ? <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>We keep this time for you for {HOLD}. Next we text you a code, to check that this phone is yours. The time is yours once our team confirms it by text.</Typography> : <Choices label="When would you like to come?" options={WANTS} value={[wants]} onPick={setWants} />}
            <Box><CustomLabel label="Date of Birth" /><RHFDatePicker<More> name="dob" control={moreForm.control} maxDate={dayjs()} /></Box>
            <Box><CustomLabel label="Email Address" /><RHFInput<More> name="email" control={moreForm.control} placeholder="Enter email address" isEmail bgWhite /></Box>
            <CustomButton type="submit">{held ? 'Ask for this time' : 'Send request'}</CustomButton>
          </Box>
        ) : null}

        {step === 'code' && who ? (
          <Box sx={stackSx}>
            <Typography component="h1" sx={registerHeadingSx}>Enter the code we texted you</Typography>
            <Typography sx={registerSubtitleSx}>We sent a 6-digit code to {who.phone}. It shows that this phone is yours, so we keep {shownTime(picked)} for the right person.</Typography>
            <Box>
              <CustomLabel label="Code" isRequired />
              <CustomInput name="code" placeholder="6 digits" ariaLabel="Code" value={code} bgWhite hasError={tried && Boolean(codeLock(code))} errorMessage={tried ? codeLock(code) : undefined} onChange={(event) => setCode(event.target.value)} />
            </Box>
            <CustomButton onClick={() => { setTried(true); if (codeLock(code)) return; void store(who, answers, { ...more, wants: PICKED, picked }); setStep('done'); }}>Keep this time</CustomButton>
            <CustomButton variant="outline" onClick={() => { setPicked(''); void store(who, answers, { ...more, wants: NO_TIME }); setStep('done'); }}>I did not get a code. Call me</CustomButton>
          </Box>
        ) : null}

        {step === 'done' ? (
          <Box sx={doneSx}>
            <CheckIcon sx={doneCheckSx} />
            <Typography component="h1" sx={registerHeadingSx}>{held ? 'Time requested' : 'Request received'}</Typography>
            <Typography sx={[registerSubtitleSx, { mt: 0 }] as never}>
              {held
                ? <>Thank you, {who?.firstName}. We are keeping {shownTime(held)} with {CLINIC.provider} for you. It is not booked yet: our team checks your request and texts you to confirm, within {HOLD}. If you feel worse, call {call}, or 911 in an emergency.</>
                : <>Thank you, {who?.firstName}. This is a request, not a booked visit: our team will call you to agree a time. If you feel worse, call {call}, or 911 in an emergency.</>}
            </Typography>
          </Box>
        ) : null}

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pt: 2, borderTop: `1px solid ${palette.neutral['10']}`, fontSize: 13 }}>
          <Box sx={{ flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
          {step === 'start' ? <Box component="button" type="button" onClick={() => setStep('blocked')} sx={{ p: 0, border: 0, background: 'none', font: 'inherit', color: palette.text.secondary, textDecoration: 'underline', cursor: 'pointer' }}>For the demo: too many requests from this phone</Box> : null}
          {step === 'code' ? <Box component="button" type="button" onClick={() => setCode('482913')} sx={{ p: 0, border: 0, background: 'none', font: 'inherit', color: palette.text.secondary, textDecoration: 'underline', cursor: 'pointer' }}>For the demo: fill in the code</Box> : null}
          {step === 'done' || step === 'call' ? <Box component={Link} to="/leads/active" sx={{ fontWeight: 600, color: palette.primary.main }}>For the demo: see this request in Leads</Box> : null}
        </Box>
      </Box>
      {snackbar}
    </Box>
  );
}
