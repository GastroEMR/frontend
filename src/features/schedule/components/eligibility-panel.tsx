import { useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Box, Skeleton, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import { CustomButton, CustomRadio, LookupDeniedHint } from '../../../components/common';
import { formatDate } from '../../../lib/formatters';
import type { CoverageOrderEnum, EligibilityCheckResponse, EligibilityStatusEnum, SettingEnum } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { EligibilityResultDialog, EligibilityStatusChip, codeLabel, moneyOrNA, useEligibilityWithProvider } from '../../patients';
import { usePatientsRetrieve } from '../../../sdk/patients';
import { useLatestEligibility, useRunEligibility } from '../hooks/use-appointment-eligibility';
import { availableOrders } from './eligibility-policy';
import {
  choiceLabelSx, choiceSx, detailsSx, errorSx, factLabelSx, factValueSx, factsSx, lastCheckedLabelSx, lastCheckedSx,
  lastCheckedValueSx, mutedSx, noticeSx, panelSx, policyHeaderSx, policyTitleSx, summarySx, titleSx, toolbarSx,
} from './eligibility-panel-styles';

const ORDERS: { value: CoverageOrderEnum; label: string }[] = [
  { value: 'PRIMARY', label: 'Primary' },
  { value: 'SECONDARY', label: 'Secondary' },
];

/** How the answer reads in the facts, with its icon colour. */
const VERDICT: Record<EligibilityStatusEnum, { label: string; color: string; Icon: typeof CheckCircleOutlineIcon }> = {
  active: { label: 'Eligible for coverage', color: palette.positive.main, Icon: CheckCircleOutlineIcon },
  inactive: { label: 'Coverage inactive', color: palette.warning['70'], Icon: HighlightOffIcon },
  no_coverage: { label: 'No coverage on file', color: palette.negative.main, Icon: HighlightOffIcon },
  error: { label: 'Could not be verified', color: palette.negative.main, Icon: ErrorOutlineIcon },
};

export interface EligibilityPanelProps {
  /** Patient uuid; nothing to check until one is picked. */
  patient?: string;
  /** Opens on this visit's newest saved check. */
  appointment?: string;
  /** What "Check eligibility" asks about; `appointment` here links the answer to the visit. */
  request: { provider?: string; date?: string; appointment?: string };
  onError: (message: string) => void;
  /** Open on arrival — the details dialog; the booking dialogs start closed to stay short. */
  defaultExpanded?: boolean;
  /** A check started (true) or ended (false) — check-in holds Collect Payment until the payer has answered. */
  onRunningChange?: (running: boolean) => void;
  /** A check came back: the visit's copay follows the new answer. */
  onChecked?: () => void;
  /**
   * The visit's copay as the desk collects it (Appointment Details: the payer's answer read for the visit's place,
   * else the copay on the policy) — shown as Patient Responsibility so this card and the Payment card never disagree.
   * Without it the card shows the payer's office-visit copay from the answer.
   */
  visitCopay?: { amount: string | null; source: string; updating?: boolean } | null;
  /**
   * The visit's place of service (`"Outpatient Hospital (22)"`): Check eligibility asks the payer about its setting
   * (Office / Outpatient / Inpatient / ASC).
   */
  placeOfService?: string;
  /**
   * The visit's network as the payer's answer reads for the visit's own service (Appointment Details). Shown as the
   * card's Network row with where it came from; without it the card has no Network row (the booking dialogs).
   */
  visitNetwork?: { value: string; serviceLabel: string; updating?: boolean } | null;
}

/** The setting a place of service reads as: 11 office, 21 inpatient, 24 ASC, anything else outpatient. */
const settingOf = (place: string): SettingEnum => {
  const code = /\((\d{2})\)\s*$/.exec(place)?.[1] ?? '';
  return code === '11' || code === '' ? 'office' : code === '21' ? 'inpatient' : code === '24' ? 'asc' : 'outpatient';
};

/** The visit's network and the service type of the payer's answer it was read from. */
function networkText(network: EligibilityPanelProps['visitNetwork']) {
  if (network?.updating) return 'Updating…';
  if (!network || !network.value) return 'Not stated by the payer for this visit';
  const label = network.value === 'out' ? 'Out of Network' : 'In Network';
  return network.serviceLabel ? `${label} — from the payer's answer for ${network.serviceLabel}` : `${label} — the payer notes the provider as such`;
}

/** The visit's copay with where it came from — the eligibility answer or the policy. */
function copayText(copay: EligibilityPanelProps['visitCopay']) {
  if (copay?.updating) return 'Updating…';
  if (!copay || copay.amount === null) return moneyOrNA(null);
  const from = copay.source === 'eligibility' ? 'from eligibility' : copay.source === 'policy' ? 'from the policy' : '';
  return from ? `${moneyOrNA(copay.amount)} (${from})` : moneyOrNA(copay.amount);
}

/** No policy of the asked-for order in force: say so in words, not as an empty facts card. */
function noCoverageText(check: EligibilityCheckResponse, asked: CoverageOrderEnum | null) {
  const which = asked && asked !== 'PRIMARY' ? `${asked.toLowerCase()} ` : '';
  return which
    ? `${check.patient.name} has no ${which}insurance on file. Add it in the patient's chart, then check again.`
    : `${check.patient.name} has no insurance on file, so this visit is self-pay unless a policy is added.`;
}

/**
 * One eligibility block for every scheduling dialog — book, edit, reschedule and the
 * details: when it was last checked, which policy to ask about, the answer's key facts
 * and the full Eligibility Report one click away. A booking whose day was checked here
 * is not checked again by the server; that answer is linked to the visit.
 */
export default function EligibilityPanel({ patient, appointment, request, onError, defaultExpanded = false, onRunningChange, onChecked, visitCopay, placeOfService, visitNetwork }: EligibilityPanelProps) {
  const [picked, setOrder] = useState<CoverageOrderEnum>('PRIMARY');
  // The patient's policies: only the orders on file are offered (none → "No insurance found"). A refused or failed
  // read offers both, as before (the server answers no-coverage itself).
  const policiesQuery = usePatientsRetrieve(patient ?? '', { query: { enabled: Boolean(patient) } });
  const policies = policiesQuery.data?.data.insurances;
  const offered = patient ? availableOrders(policies, ORDERS.map((o) => o.value)) : undefined;
  const noPolicy = offered !== undefined && offered.length === 0;
  // A patient with only a secondary policy is checked on it without a click.
  const order: CoverageOrderEnum = offered?.length && !offered.includes(picked) ? offered[0] : picked;
  // The radio picks the policy shown as well as the one checked next.
  const saved = useLatestEligibility(patient, appointment, order);
  // The answer just run, with the order it was asked for (a no-coverage answer names no policy).
  const [fresh, setFresh] = useState<{ check: EligibilityCheckResponse; asked: CoverageOrderEnum } | null>(null);
  const [viewing, setViewing] = useState(false);
  // An answer about another patient (the booking form's pick changed) is not shown.
  const current = fresh && fresh.check.patient.uuid === patient && fresh.asked === order ? fresh : null;
  const check = current?.check ?? saved.check;
  // For this appointment with its provider; refused (no valid NPI, not approved in Claim.MD): Change Provider.
  const run = useEligibilityWithProvider({
    run: useRunEligibility(),
    onResult: (answer, asked) => {
      setFresh({ check: answer, asked: asked.coverage_order ?? 'PRIMARY' });
      onChecked?.();
    },
    onError,
  });

  // Where the visit is (the details dialog only, with `placeOfService`): the payer is asked about the booked setting.
  const visitSetting = placeOfService !== undefined ? settingOf(placeOfService) : null;

  const runCheck = async (setting?: SettingEnum) => {
    if (!patient) return;
    onRunningChange?.(true);
    try {
      const body = {
        patient,
        coverage_order: order,
        ...(setting ? { setting } : {}),
        ...(request.provider ? { provider: request.provider } : {}),
        ...(request.date ? { date: request.date } : {}),
        ...(request.appointment ? { appointment: request.appointment } : {}),
      };
      await run.check(body);
    } finally {
      onRunningChange?.(false);
    }
  };

  const facts = (c: EligibilityCheckResponse): [string, React.ReactNode][] => {
    const verdict = VERDICT[c.status];
    return [
      ['Eligibility', <><verdict.Icon sx={{ fontSize: 18, color: verdict.color }} />{verdict.label}</>],
      ['Payer Name', c.payer],
      ['Payer Type', c.payer_type],
      ['Member ID', c.member_id],
      ['Plan Name', c.plan_name || c.plan],
      ['Group Number', c.insured.group_number],
      ['Group Name', c.group_name],
      // The visit's amount due is the patient's responsibility; without a visit it is the payer's office-visit copay.
      [visitCopay !== undefined ? 'Patient Responsibility' : 'Copay Amount', visitCopay !== undefined ? copayText(visitCopay) : moneyOrNA(c.summary.copay)],
      ...(visitNetwork !== undefined ? [['Network', networkText(visitNetwork)] as [string, React.ReactNode]] : []),
      ['Effective Date', formatDate(c.plan_begin || c.effective_start || null)],
      ['Service Date', formatDate(c.service_date)],
    ];
  };

  return (
    <>
    <Accordion disableGutters elevation={0} defaultExpanded={defaultExpanded} sx={panelSx}>
      <AccordionSummary expandIcon={<ExpandMoreIcon sx={{ fontSize: 20 }} />} sx={summarySx}>
        <ShieldOutlinedIcon sx={{ fontSize: 20, color: palette.text.secondary }} />
        <Typography sx={titleSx}>Insurance Eligibility</Typography>
        {check ? (
          <>
            <EligibilityStatusChip status={check.status} />
            <Typography sx={{ ...mutedSx, display: { xs: 'none', sm: 'block' } }}>Checked {formatDate(check.checked_at)}</Typography>
          </>
        ) : saved.isLoading ? (
          <Skeleton width={110} />
        ) : (
          <Typography sx={mutedSx}>Not checked yet</Typography>
        )}
      </AccordionSummary>

      <AccordionDetails sx={detailsSx}>
        <Box sx={toolbarSx}>
          {check ? (
            <Box sx={lastCheckedSx}>
              <Typography sx={lastCheckedLabelSx}>Eligibility Last Checked</Typography>
              <Typography sx={lastCheckedValueSx}>{formatDate(check.checked_at)}</Typography>
            </Box>
          ) : <span />}
          {!noPolicy && (
          <PermissionGate permission="schedule.run_eligibility_check">
            <CustomButton variant="outline" size="sm" disabled={!patient} loading={run.isPending}
              onClick={() => void runCheck(visitSetting ?? undefined)}>
              {check ? 'Run again' : 'Check eligibility'}
            </CustomButton>
          </PermissionGate>
          )}
        </Box>

        {!noPolicy && (
        <Box sx={choiceSx} role="radiogroup" aria-label="Insurance to check">
          <Typography sx={choiceLabelSx}>Insurance to check</Typography>
          {/* The orders on file decide which radios exist — don't offer both before the policies are in. */}
          {policiesQuery.isLoading && <Skeleton width={160} />}
          {!policiesQuery.isLoading && ORDERS.filter((o) => !offered || offered.includes(o.value)).map((o) => (
            <CustomRadio
              key={o.value} name="eligibility-order" label={o.label} value={o.value}
              checked={order === o.value} onChange={() => setOrder(o.value)}
            />
          ))}
        </Box>
        )}

        {saved.isLoading || run.isPending ? (
          <Box>
            <Skeleton width={200} height={28} />
            <Skeleton variant="rounded" height={160} />
          </Box>
        ) : noPolicy ? (
          <Box role="note" sx={noticeSx}>
            <InfoOutlinedIcon sx={{ fontSize: 18 }} />
            No insurance found. Add a policy in the patient's chart to check eligibility; until then this visit is self-pay.
          </Box>
        ) : check?.status === 'no_coverage' ? (
          <Box role="note" sx={noticeSx}>
            <InfoOutlinedIcon sx={{ fontSize: 18 }} />
            {noCoverageText(check, current?.asked ?? null)}
          </Box>
        ) : check ? (
          <Box>
            <Box sx={policyHeaderSx}>
              <Box sx={policyTitleSx}>
                <ShieldOutlinedIcon sx={{ fontSize: 20 }} />
                {codeLabel(check.coverage_order) || 'No'} Insurance
              </Box>
              <CustomButton variant="text" size="sm" onClick={() => setViewing(true)}>View Report</CustomButton>
            </Box>
            <Box sx={factsSx}>
              {facts(check).map(([label, value]) => (
                <Box key={label} sx={{ display: 'contents' }}>
                  <Box sx={factLabelSx}>{label}</Box>
                  <Box sx={factValueSx}>{value || '—'}</Box>
                </Box>
              ))}
            </Box>
            {check.source === 'on_file' && (
              <Typography sx={{ ...mutedSx, mt: 1 }}>Policy on file — not checked with the payer.</Typography>
            )}
            {check.status === 'error' && check.error_message && <Typography sx={errorSx}>{check.error_message}</Typography>}
          </Box>
        ) : saved.denied ? (
          <LookupDeniedHint thing="eligibility history" />
        ) : (
          <Typography sx={mutedSx}>
            {patient
              ? `${order === 'PRIMARY' ? 'Primary' : 'Secondary'} insurance not checked yet. Check eligibility to see what the payer has on file.`
              : 'Select a patient to check eligibility.'}
          </Typography>
        )}
      </AccordionDetails>

      <EligibilityResultDialog open={viewing && check !== null} check={check} onClose={() => setViewing(false)} />
      {run.providerDialog}
    </Accordion>
    </>
  );
}
