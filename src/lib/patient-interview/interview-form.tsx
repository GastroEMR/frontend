import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { useWatch, type Control } from 'react-hook-form';
import { MaterialSymbol } from '../../components/common';
import { palette } from '../../theme/palette';
import {
  AllergiesSection,
  ChecklistSection,
  ConsentsSection,
  DemographicsSection,
  Divider,
  EmailSection,
  NotesSection,
  PatientFacts,
  SocialHistorySection,
} from './interview-sections';
import { CARD_PAD, cardHeadSx, cardIconSx, cardSx } from './interview-styles';
import { answeredSections } from './progress';
import { INTERVIEW_SECTIONS, type InterviewSectionId } from './sections';
import type { InterviewAnswers } from './schema';

/** Who the form is about, as the header prints it. */
export interface InterviewSubject {
  firstName: string;
  lastName: string;
  mrn: string;
  dob: string;
  age: string;
  /** Date of birth, ISO â€” bounds the "When:" pickers. Blank when unknown. */
  born: string;
}

/**
 * `portal` / `staff` edit. `print` and `view` are both read-only: `print`
 * disables every control (grey, for a sheet that is printed); `view` keeps
 * them in their filled colours and just refuses input â€” the chart reading a
 * signed form wants the ticks in ink, not in grey.
 */
export type InterviewMode = 'portal' | 'staff' | 'print' | 'view';

export interface InterviewFormProps {
  control: Control<InterviewAnswers>;
  subject: InterviewSubject;
  /**
   * `portal` and `staff` edit; `print` renders every control disabled and
   * drops the rail. Same sections in all three, so the paper agrees with the
   * screen and the review tab agrees with what the patient saw.
   */
  mode: InterviewMode;
  /**
   * The signature step, or the printout's signature line. An editable form
   * (portal or staff) signs inside the Consents card; read-only ones put it
   * after the last section.
   */
  footer?: ReactNode;
  /**
   * How far from the top of the scroll container the rail and the phone's
   * chip strip pin, in px per breakpoint. The host knows what it has pinned
   * above the form (the portal page keeps its title bar sticky); the form
   * does not.
   */
  stickyOffset?: { xs: number; md: number };
}

/** Height of the phone's chip strip, so a jump lands below it. */
const CHIP_STRIP_H = 52;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'flex', gap: 0.75, minWidth: 0, fontSize: 14 }}>
      <Typography component="span" sx={{ fontSize: 14, color: palette.text.secondary, flexShrink: 0 }}>
        {label}:
      </Typography>
      <Typography component="span" sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>
        {value || 'â€”'}
      </Typography>
    </Box>
  );
}

/**
 * The Patient Interview Form, section by section, in one scrolling page.
 *
 * ONE PAGE, NOT A WIZARD. The paper is three pages and the rail says how much
 * is left; a step-per-section wizard hides that, and hides the section the
 * patient wants to go back to. From `md` the rail is a numbered left column
 * that ticks each answered section and highlights the one being read; on a
 * phone it is a sticky strip of chips that scrolls sideways.
 */
export default function InterviewForm({
  control,
  subject,
  mode,
  footer,
  stickyOffset = { xs: 0, md: 16 },
}: InterviewFormProps) {
  const print = mode === 'print';
  const readOnly = print || mode === 'view';
  const inert = mode === 'view';
  const withRail = !readOnly;
  const sectionRefs = useRef<Partial<Record<InterviewSectionId, HTMLElement | null>>>({});
  const [active, setActive] = useState<InterviewSectionId>('patient');

  const jump = (id: InterviewSectionId) =>
    sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Highlight the section being read: the one crossing a band a third of
  // the way down the viewport.
  useEffect(() => {
    if (!withRail) return;
    const spy = new IntersectionObserver(
      (entries) =>
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry) => setActive(entry.target.id.replace('interview-', '') as InterviewSectionId)),
      { rootMargin: '-35% 0px -60% 0px' },
    );
    Object.values(sectionRefs.current).forEach((node) => node && spy.observe(node));
    return () => spy.disconnect();
  }, [withRail]);

  /*
   * Each section is a white card: a head with the section's icon in a tinted
   * tile, its place in the form and its title, then the fields. On paper the
   * card drops and the head is a rule.
   */
  const section = (id: InterviewSectionId, children: ReactNode) => {
    const index = INTERVIEW_SECTIONS.findIndex((item) => item.id === id);
    const meta = INTERVIEW_SECTIONS[index];
    return (
      <Box
        key={id}
        id={`interview-${id}`}
        component="section"
        ref={(node: HTMLElement | null) => {
          sectionRefs.current[id] = node;
        }}
        sx={{
          // A jump lands the heading just under whatever is pinned above.
          scrollMarginTop: { xs: stickyOffset.xs + CHIP_STRIP_H + 16, md: stickyOffset.md + 16 },
          breakInside: 'avoid',
          overflow: 'hidden',
          ...(print ? { borderRadius: 0 } : cardSx),
        }}
      >
        {print ? (
          <Box sx={{ pb: 0.5, mb: 1, borderBottom: `1.5px solid ${palette.text.primary}` }}>
            <Typography component="h2" sx={{ fontSize: 13, fontWeight: 700, color: palette.text.primary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {meta.label}
            </Typography>
          </Box>
        ) : (
          <Box sx={cardHeadSx}>
            <Box sx={cardIconSx}>
              <meta.Icon sx={{ fontSize: 20 }} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 12, fontWeight: 500, color: palette.text.secondary }}>
                Section {index + 1} of {INTERVIEW_SECTIONS.length}
              </Typography>
              <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}>
                {meta.label}
              </Typography>
            </Box>
          </Box>
        )}
        <Box sx={print ? undefined : { p: CARD_PAD }}>{children}</Box>
      </Box>
    );
  };

  const facts: [string, string][] = [
    ['First Name', subject.firstName],
    ['Last Name', subject.lastName],
    ['MRN', subject.mrn],
    ['Date of Birth', subject.dob],
    ['Age', subject.age],
  ];
  const signInConsents = !readOnly && !!footer;

  const body = (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: print ? 1.25 : 2,
        minWidth: 0,
        ...(inert && { pointerEvents: 'none', userSelect: 'text' }),
      }}
    >
      {section(
        'patient',
        print ? (
          <Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(14rem, 100%), 1fr))', gap: 1, mb: 2 }}>
              {facts.map(([label, value]) => (
                <Fact key={label} label={label} value={value} />
              ))}
            </Box>
            <NotesSection control={control} readOnly />
          </Box>
        ) : (
          <Box sx={{ display: 'grid', gap: 2.5 }}>
            <PatientFacts facts={facts} />
            <NotesSection control={control} />
          </Box>
        ),
      )}
      {section('email', <EmailSection control={control} readOnly={print} />)}
      {section('demographics', <DemographicsSection control={control} readOnly={print} />)}
      {section('allergies', <AllergiesSection control={control} readOnly={print} inert={inert} />)}
      {section(
        'immunizations',
        <ChecklistSection control={control} readOnly={print} inert={inert} born={subject.born} name="immunizations" otherCount={0} />,
      )}
      {section(
        'studies',
        <ChecklistSection control={control} readOnly={print} inert={inert} born={subject.born} name="studies" otherCount={1} />,
      )}
      {section(
        'conditions',
        <ChecklistSection control={control} readOnly={print} inert={inert} born={subject.born} name="conditions" otherCount={2} />,
      )}
      {section(
        'procedures',
        <ChecklistSection control={control} readOnly={print} inert={inert} born={subject.born} name="procedures" otherCount={2} />,
      )}
      {section('social', <SocialHistorySection control={control} readOnly={print} inert={inert} />)}
      {section(
        'consents',
        <Box sx={{ display: 'grid', gap: 3 }}>
          <ConsentsSection control={control} readOnly={print} />
          {signInConsents && (
            <>
              <Divider />
              {footer}
            </>
          )}
        </Box>,
      )}
      {!signInConsents && footer}
    </Box>
  );

  if (!withRail) return body;

  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 1.5, md: 3 },
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '15rem minmax(0, 1fr)' },
        alignItems: 'start',
      }}
    >
      <SectionRail control={control} active={active} onJump={jump} top={stickyOffset} />
      {body}
    </Box>
  );
}

/** "3 of 10 sections answered" over a thin bar — the same count as the rail's ticks. */
export function InterviewProgress({ control }: { control: Control<InterviewAnswers> }) {
  const done = answeredSections(useWatch({ control }) as InterviewAnswers).size;
  const total = INTERVIEW_SECTIONS.length;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      <Box
        role="progressbar"
        aria-label="Sections answered"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={total}
        sx={{ flex: 1, maxWidth: 420, height: 6, borderRadius: '99px', backgroundColor: palette.neutral['10'], overflow: 'hidden' }}
      >
        <Box sx={{ height: '100%', width: `${(done / total) * 100}%`, borderRadius: 'inherit', backgroundColor: palette.primary['50'], transition: 'width 300ms ease' }} />
      </Box>
      <Typography sx={{ fontSize: 12.5, color: palette.text.secondary, whiteSpace: 'nowrap' }}>
        {done} of {total} sections answered
      </Typography>
    </Box>
  );
}

/**
 * The section menu: a numbered column from `md`, a sideways chip strip on a
 * phone. A section's number turns into a tick once anything in it is answered.
 */
function SectionRail({
  control,
  active,
  onJump,
  top,
}: {
  control: Control<InterviewAnswers>;
  active: InterviewSectionId;
  onJump: (id: InterviewSectionId) => void;
  top: { xs: number; md: number };
}) {
  const done = answeredSections(useWatch({ control }) as InterviewAnswers);
  const navRef = useRef<HTMLElement>(null);

  // Phone: slide the strip to the current chip â€” sideways only, never the page.
  useEffect(() => {
    const nav = navRef.current;
    const chip = nav?.querySelector<HTMLElement>('[aria-current="true"]');
    if (nav && chip) {
      nav.scrollTo({ left: chip.offsetLeft - 16, behavior: 'smooth' });
    }
  }, [active]);

  return (
    <Box
      ref={navRef}
      component="nav"
      aria-label="Form sections"
      sx={{
        position: 'sticky',
        top: { xs: top.xs, md: top.md },
        zIndex: 2,
        backgroundColor: palette.background.default,
        border: `1px solid ${palette.neutral['10']}`,
        boxShadow: palette.shadow.sm,
        display: 'flex',
        flexDirection: { xs: 'row', md: 'column' },
        gap: { xs: 0.75, md: 0 },
        p: 1,
        // Phone: a full-bleed strip that scrolls sideways.
        overflowX: { xs: 'auto', md: 'visible' },
        scrollbarWidth: 'none',
        mx: { xs: -2, md: 0 },
        borderRadius: { xs: 0, md: '12px' },
        borderLeft: { xs: 'none', md: `1px solid ${palette.neutral['10']}` },
        borderRight: { xs: 'none', md: `1px solid ${palette.neutral['10']}` },
      }}
    >
      {INTERVIEW_SECTIONS.map((item, index) => {
        const isActive = item.id === active;
        const isDone = done.has(item.id);
        return (
          <Box
            key={item.id}
            component="button"
            type="button"
            aria-current={isActive}
            onClick={() => onJump(item.id)}
            sx={{
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 1.25,
              px: { xs: 1.5, md: 1.25 },
              pl: { xs: 1, md: 1.25 },
              py: { xs: 0.875, md: 1.125 },
              textAlign: 'left',
              whiteSpace: { xs: 'nowrap', md: 'normal' },
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: isActive ? 600 : 500,
              color: isActive ? palette.primary['70'] : palette.text.primary,
              backgroundColor: isActive ? palette.primary['00'] : 'transparent',
              border: { xs: `1px solid ${palette.neutral['10']}`, md: 'none' },
              borderRadius: { xs: '99px', md: '8px' },
              cursor: 'pointer',
              '&:hover': { backgroundColor: isActive ? palette.primary['00'] : palette.background.page },
            }}
          >
            <Box
              component="span"
              sx={{
                width: 22,
                height: 22,
                flexShrink: 0,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                fontSize: 11,
                fontWeight: 700,
                border: '1px solid',
                ...(isActive
                  ? { backgroundColor: palette.primary['50'], borderColor: palette.primary['50'], color: palette.solid.white }
                  : isDone
                    ? { backgroundColor: palette.primary['00'], borderColor: palette.primary['20'], color: palette.primary['50'] }
                    : { backgroundColor: palette.background.page, borderColor: palette.neutral['10'], color: palette.text.secondary }),
              }}
            >
              {isDone && !isActive ? <MaterialSymbol name="done" size={15} /> : index + 1}
            </Box>
            <Box component="span" sx={{ minWidth: 0 }}>
              {item.label}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
