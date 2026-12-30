import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { Link, useSearchParams } from 'react-router-dom';
import { CustomButton, CustomInput } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { TonePill } from '../../referrals/components/referral-badges';
import { HISTORY_QUESTIONS, SYMPTOM_QUESTIONS, type KioskAnswers, type KioskQuestion } from '../data/room-kiosk-data';
import { useRoomKiosk } from '../hooks/use-room-kiosk';

type Step = 'welcome' | 'history' | 'symptoms' | 'done';

const cardSx = {
  width: '100%', maxWidth: 620, display: 'flex', flexDirection: 'column', gap: 2.5, p: { xs: 3, sm: 5 }, borderRadius: '20px',
  backgroundColor: palette.common.white, border: `1px solid ${palette.neutral['10']}`,
};
const headSx = { fontSize: { xs: 24, sm: 30 }, fontWeight: 700, lineHeight: 1.25, color: palette.text.primary };
const textSx = { fontSize: { xs: 16, sm: 18 }, lineHeight: 1.55, color: palette.text.secondary };
const bigSx = { minHeight: 56, fontSize: 18, width: '100%' };

/** One set of questions: Yes or No each, and a text box after a Yes. */
function Questions({ questions, answers, hint, onChange }: { questions: KioskQuestion[]; answers: KioskAnswers; hint: string; onChange: (answers: KioskAnswers) => void }) {
  return (
    <>
      {questions.map(({ id, ask }) => {
        const answer = answers[id];
        return (
          <Box key={id} role="group" aria-label={ask}>
            <Typography sx={{ mb: 1, fontSize: 17, fontWeight: 600, color: palette.text.primary }}>{ask}</Typography>
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              {([true, false] as const).map((yes) => (
                <CustomButton key={String(yes)} variant={answer?.yes === yes ? 'primary' : 'outline'} size="md" aria-pressed={answer?.yes === yes} onClick={() => onChange({ ...answers, [id]: { yes, text: yes ? answer?.text ?? '' : '' } })}>{yes ? 'Yes' : 'No'}</CustomButton>
              ))}
            </Box>
            {answer?.yes ? <Box sx={{ mt: 1 }}><CustomInput name={id} ariaLabel={`${ask} Tell us more`} placeholder={hint} value={answer.text} multiline rows={2} bgWhite maxLength={300} onChange={(event) => onChange({ ...answers, [id]: { yes: true, text: event.target.value } })} /></Box> : null}
          </Box>
        );
      })}
    </>
  );
}

/**
 * The kiosk tablet in the exam room (`/room-kiosk?visit=<appointment>`): the patient says what changed in the medical
 * history, then answers about symptoms. The answers show as notes on that visit's Room kiosk panel. A design on the
 * dummy data only: the route does not exist on the real API.
 */
export default function RoomKioskPage() {
  const [params] = useSearchParams();
  const visit = params.get('visit') ?? 'demo';
  const run = useRoomKiosk(visit);
  const [step, setStep] = useState<Step>('welcome');
  const [answers, setAnswers] = useState<KioskAnswers>({});
  const answered = (questions: KioskQuestion[]) => questions.every(({ id }) => answers[id]);

  return (
    <Box sx={{ height: '100dvh', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, px: 2, py: { xs: 2, sm: 4 }, backgroundColor: palette.neutral['05'] }}>
      <Box sx={{ width: '100%', maxWidth: 620, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box component="img" src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" sx={{ height: 30 }} />
        {step === 'history' || step === 'symptoms' ? <CustomButton variant="outline" size="md" onClick={() => { setAnswers({}); setStep('welcome'); }}>Start over</CustomButton> : null}
      </Box>

      <Box component="main" sx={cardSx}>
        {step === 'welcome' ? (
          <>
            <div>
              <Typography component="h1" sx={headSx}>While you wait for your provider</Typography>
              <Typography sx={[textSx, { mt: 1 }] as never}>Please answer a few questions about your health. It takes about 2 minutes. Your provider reads your answers before coming in.</Typography>
            </div>
            <CustomButton sx={bigSx} onClick={() => { run.start(); setStep('history'); }}>Start</CustomButton>
          </>
        ) : null}

        {step === 'history' ? (
          <>
            <div>
              <Typography component="h1" sx={headSx}>Has anything changed?</Typography>
              <Typography sx={[textSx, { mt: 1 }] as never}>Tell us what changed in your medical history since your last visit.</Typography>
            </div>
            <Questions questions={HISTORY_QUESTIONS} answers={answers} hint="What changed?" onChange={setAnswers} />
            <CustomButton sx={bigSx} disabled={!answered(HISTORY_QUESTIONS)} onClick={() => setStep('symptoms')}>Continue</CustomButton>
          </>
        ) : null}

        {step === 'symptoms' ? (
          <>
            <div>
              <Typography component="h1" sx={headSx}>How do you feel today?</Typography>
              <Typography sx={[textSx, { mt: 1 }] as never}>Tell us about your symptoms.</Typography>
            </div>
            <Questions questions={SYMPTOM_QUESTIONS} answers={answers} hint="Where, how often, since when?" onChange={setAnswers} />
            <CustomButton sx={bigSx} disabled={!answered(SYMPTOM_QUESTIONS)} onClick={() => { run.submit(answers); setStep('done'); }}>Finish</CustomButton>
            <CustomButton variant="outline" sx={bigSx} onClick={() => setStep('history')}>Back</CustomButton>
          </>
        ) : null}

        {step === 'done' ? (
          <Box role="status" sx={{ display: 'grid', justifyItems: 'center', gap: 2, textAlign: 'center' }}>
            <CheckIcon sx={{ fontSize: 64, color: palette.positive['70'] }} />
            <Typography component="h1" sx={headSx}>Thank you. Your provider will see this.</Typography>
          </Box>
        ) : null}
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 1.5, fontSize: 13, color: palette.text.secondary, '& a': { color: palette.primary.main } }}>
        <Box sx={{ flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
        <span>Sample questions. The clinic supplies the final ones.</span>
        {params.get('visit') ? <Link to={`/encounters/visit/${visit}`}>Staff view</Link> : null}
      </Box>
    </Box>
  );
}
