import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import {
  CardSkeleton, CustomButton, CustomDialog, CustomLabel, CustomRadio, DataTable, type DataTableColumn,
} from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { RemitAdjustment, RemitClaim, RemitDetail, SecondaryLine } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useCollectionAccount } from '../../hooks/use-collections';
import { useClaimLines, useRemitDetail } from '../../hooks/use-remits';
import { apiMessage, DASH, money, numericCellSx, secondaryTextSx } from '../billing-format';
import { cardSx, errorTextSx, mutedTextSx, sectionTitleSx } from '../claims/claim-editor-styles';
import {
  emptyPostEra, hasPatientShare, postEraSchema, postEraTotals, secondaryGap, secondaryOutcome, secondaryPolicyOn, toRemitClaimPost, WRITE_OFF_REASON, type PostEraValues,
} from './post-era-schema';
import { CLAIM_STATUS_CODES } from './remit-entry-schema';
import { REMIT_SOURCE_LABEL } from './remits-data';
import SecondaryCobDialog from './secondary-cob-dialog';
import SecondaryEligibility from './secondary-eligibility';

const usd = (value: number) => formatMoney(value, { symbol: true });
/** "CO-45 $15.00" — group, CARC and amount, as a biller reads an adjustment. */
const adjustmentText = (adjustments: readonly RemitAdjustment[]) =>
  adjustments.map((a) => `${a.group}-${a.code} ${money(a.amount, { symbol: true })}`).join(', ') || DASH;

/**
 * Post ERA (W11) — one remit claim posted by a person. The ERA is the
 * payer's EOB and posts exactly as sent, so it is shown read only; the one
 * decision is this ERA's patient responsibility: bill the patient, or write
 * it off with a reason.
 */
export default function PostEra({ uuid, claimUuid, success, error }: {
  uuid: string;
  claimUuid: string;
  success: (message: string) => void;
  error: (message: string) => void;
}) {
  const navigate = useNavigate();
  const { remit, isLoading, isError } = useRemitDetail(uuid);
  const back = () => navigate(`/billing/remits/${uuid}`);
  const rc = remit?.claims.find((claim) => claim.uuid === claimUuid);

  if (isLoading) return <><Header onBack={back} /><CardSkeleton fields={8} /></>;
  const problem = isError || !remit || !rc ? 'This remit claim could not be loaded. Go back and try again.'
    : !rc.claim ? 'Match this remit claim to one of our claims on the remit first.'
      : rc.posted_at ? 'This remit claim is already posted.' : null;
  if (problem || !remit || !rc) {
    return (
      <>
        <Header onBack={back} />
        <Typography sx={{ ...secondaryTextSx, fontSize: 14 }}>{problem}</Typography>
      </>
    );
  }
  return <PostEraForm remit={remit} rc={rc} onBack={back} success={success} error={error} />;
}

function Header({ onBack, rc, children }: { onBack: () => void; rc?: RemitClaim; children?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
      <IconButton aria-label="Back to the remit" onClick={onBack} sx={{ color: palette.text.primary, p: 0.75 }}>
        <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
      </IconButton>
      <Typography component="h1" sx={{ fontSize: { xs: 16, sm: 20 }, fontWeight: 600, color: palette.text.primary }}>Post ERA</Typography>
      {rc?.claim && <Typography sx={mutedTextSx}>{rc.claim.claim_number}{rc.patient_name ? ` · ${rc.patient_name}` : ''}</Typography>}
      {children && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, ml: 'auto' }}>{children}</Box>}
    </Box>
  );
}

function PostEraForm({ remit, rc, onBack, success, error }: {
  remit: RemitDetail;
  rc: RemitClaim;
  onBack: () => void;
  success: (message: string) => void;
  error: (message: string) => void;
}) {
  const { postReviewed } = useRemitDetail(remit.uuid);
  const secondary = rc.secondary_payer;
  const { control, handleSubmit } = useForm<PostEraValues>({ resolver: zodResolver(postEraSchema), defaultValues: emptyPostEra(!!secondary) });
  const ours = useClaimLines(rc.claim!.uuid);
  const ourLine = new Map((ours.lines ?? []).map((line) => [line.uuid, `${line.line_number}. ${line.procedure_code}`]));
  // An ERA line on none of our claim's lines has nowhere to post; the API refuses it (`LINE_NOT_MATCHED`).
  const unmatched = rc.lines.filter((line) => !line.claim_line);
  const navigate = useNavigate();
  // No secondary in force on the DOS: Process with Secondary stays in view, disabled, saying what to fix on the patient.
  const gap = !secondary && ours.claim && rc.service_date ? secondaryGap(ours.claim.patient_policies, rc.service_date) : undefined;
  const patientUuid = ours.claim?.patient.uuid;
  // Process with Secondary: the secondary policy is checked with the payer for the DOS before the balance goes to it.
  const eligibility = secondary && patientUuid && rc.service_date ? (
    <SecondaryEligibility
      patientUuid={patientUuid}
      insuranceUuid={secondaryPolicyOn(ours.claim?.patient_policies ?? [], rc.service_date)?.uuid ?? ''}
      serviceDate={rc.service_date}
      // TODO(sdk:gen): typed here until the SDK has the claim's `appointment`.
      appointmentUuid={(ours.claim as { appointment?: string | null } | undefined)?.appointment ?? undefined}
      onError={error}
    />
  ) : undefined;

  // Process with Secondary: the secondary claim's COB is checked in its dialog before anything posts.
  const [checkingCob, setCheckingCob] = useState(false);
  const number = rc.claim!.claim_number;

  /**
   * Posts. `secondaryLines`: the COB the biller checked in the secondary dialog; the claim it builds is scrubbed and,
   * when clean, sent to Claim.MD by the API. A refusal (a line that does not balance) posts nothing and keeps the
   * dialog open; the return says whether the post went through.
   */
  const post = async (values: PostEraValues, secondaryLines?: SecondaryLine[], useCredit?: boolean) => {
    let posted: RemitDetail;
    try {
      const data = { ...toRemitClaimPost(values, useCredit), ...(secondaryLines && { secondary_lines: secondaryLines }) };
      posted = (await postReviewed.mutateAsync({ uuid: remit.uuid, claimUuid: rc.uuid, data })).data;
    } catch (e) {
      error(apiMessage(e));
      return false;
    }
    if (values.patientResponsibility !== 'secondary') {
      success(`${number} posted.`);
    } else {
      const built = posted.claims.find((claim) => claim.uuid === rc.uuid);
      const said = secondaryOutcome(built?.secondary_claim ? built.secondary_claim_status : null, secondary);
      (said.ok ? success : error)(`${number} posted. ${said.message}`);
    }
    onBack();
    return true;
  };

  // The patient's credit (wallet + the visit's check-in copay) pays the bill only when the biller says so here;
  // with none on file (or the account unread) Post goes straight through and the visit's copay pays the share.
  const account = useCollectionAccount(patientUuid ?? null);
  const credit = Number(account.account?.credit ?? 0);
  const [askingCredit, setAskingCredit] = useState<PostEraValues | null>(null);

  const submit = handleSubmit((values) => {
    if (values.patientResponsibility === 'secondary' && ours.lines) {
      setCheckingCob(true);
      return;
    }
    if (values.patientResponsibility === 'bill' && hasPatientShare(rc, !!secondary) && credit > 0) {
      setAskingCredit(values);
      return;
    }
    return post(values);
  });
  /** The credit prompt's answer: post, paying the patient's invoice from credit or leaving it open. */
  const answerCredit = async (useCredit: boolean) => {
    if (askingCredit && await post(askingCredit, undefined, useCredit)) setAskingCredit(null);
  };
  /** The secondary dialog's Create: the post, with the lines it checked. */
  const createSecondary = async (lines: SecondaryLine[]) => {
    if (await post({ patientResponsibility: 'secondary', note: '' }, lines)) setCheckingCob(false);
  };
  const busy = postReviewed.isPending;
  // Paid completely: no patient share to bill, write off or send to the secondary — only the post is left.
  const hasShare = hasPatientShare(rc, !!secondary);

  const facts: [string, string][] = [
    ['Patient', rc.patient_name || DASH],
    ['Claim ID', rc.claim!.claim_number],
    ['Payers Claim ID', rc.payer_icn || DASH],
    ['Payer', remit.payer_name || DASH],
    ['Check/EFT number', remit.check_number || DASH],
    ['Service Date', formatDate(rc.service_date)],
    ['ERA Status', CLAIM_STATUS_CODES.find((code) => code.value === rc.status_code)?.label ?? (rc.status_code || DASH)],
    ['ERA Received By', REMIT_SOURCE_LABEL[remit.source]],
    ['ERA Received Date', formatDate(remit.received_at)],
  ];

  type Line = RemitClaim['lines'][number];
  const columns: DataTableColumn<Line>[] = [
    { id: 'n', label: '#', width: 48, render: (_, index) => index + 1 },
    { id: 'code', label: 'CPT Code', width: 130, render: (line) => [line.proc_code, ...((line.modifiers as string[] | null) ?? [])].join(' · ') || DASH },
    {
      id: 'ours', label: 'Claim Line', width: 140,
      render: (line) => (line.claim_line
        ? ours.isLoading ? <Skeleton variant="text" width={80} /> : ourLine.get(line.claim_line) ?? DASH
        : <Typography component="span" sx={{ fontSize: 14, color: palette.negative.main }}>Not matched</Typography>),
    },
    { id: 'dos', label: 'Service Date', width: 120, render: (line) => formatDate(line.service_date) },
    { id: 'units', label: 'Unit', width: 70, render: (line) => Number(line.units) },
    { id: 'charge', label: 'Charge Amount ($)', width: 150, align: 'right', cellSx: numericCellSx, render: (line) => money(line.charge) },
    { id: 'allowed', label: 'Allowed Amount ($)', width: 150, align: 'right', cellSx: numericCellSx, render: (line) => money(line.allowed) },
    { id: 'paid', label: 'Payment Amount ($)', width: 150, align: 'right', cellSx: numericCellSx, render: (line) => money(line.paid) },
    { id: 'adjustments', label: 'Adjustments', width: 260, render: (line) => adjustmentText(line.adjustments) },
  ];

  return (
    <Box component="form" noValidate onSubmit={(e) => void submit(e)}>
      <Header onBack={onBack} rc={rc}>
        <CustomButton variant="outline" onClick={onBack} disabled={busy}>Cancel</CustomButton>
        <CustomButton type="submit" disabled={unmatched.length > 0} loading={postReviewed.isPending}>Post</CustomButton>
      </Header>
      <Box sx={{ ...cardSx, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))' }, gap: 2 }}>
        {facts.map(([label, value]) => (
          <Box key={label} sx={{ minWidth: 0 }}>
            <Typography sx={{ ...secondaryTextSx, fontSize: 12 }}>{label}</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 500, overflowWrap: 'anywhere' }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <Totals control={control} rc={rc} />

      <Box sx={cardSx}>
        <Typography sx={sectionTitleSx}>Service Lines</Typography>
        <DataTable<Line> ariaLabel="Service lines on the ERA" columns={columns} rows={[...rc.lines]} getRowKey={(line) => String(rc.lines.indexOf(line))} minWidth={1180} />
        {rc.claim_adjustments.length > 0 && (
          <Typography sx={{ ...mutedTextSx, mt: 1 }}>
            Claim-level adjustments (spread across the lines by charge): {adjustmentText(rc.claim_adjustments)}
          </Typography>
        )}
        {unmatched.length > 0 && (
          <Typography sx={errorTextSx}>
            {unmatched.map((line) => line.proc_code).join(', ')} on the ERA match no line of {rc.claim!.claim_number}; it cannot be posted here.
          </Typography>
        )}
      </Box>

      <PatientShare
        control={control}
        settled={!hasShare}
        secondary={secondary ? `A new secondary claim goes to ${secondary}: the full charges, with the primary's paid amount and adjustments (COB), so the secondary pays toward the PR amount and any "not this payer" denial such as CO-197 (no authorization). The patient is billed only after the secondary answers.` : undefined}
        noSecondary={gap}
        eligibility={eligibility}
        onAddSecondary={patientUuid ? () => navigate(`/patients/${patientUuid}/profile/insurance`) : undefined}
      />
      {checkingCob && secondary && ours.lines && (
        <SecondaryCobDialog
          rc={rc}
          claimLines={ours.lines}
          paidDate={remit.paid_date}
          secondary={secondary}
          primary={remit.payer_name}
          creating={postReviewed.isPending}
          onClose={() => setCheckingCob(false)}
          onCreate={createSecondary}
          eligibility={eligibility}
        />
      )}
      {askingCredit && (
        <CustomDialog width={{ xs: '90vw', sm: 480 }} title="Pay from Patient Credit?" open onClose={() => { if (!busy) setAskingCredit(null); }}>
          <Typography sx={{ fontSize: 14, mb: 2 }}>
            {rc.patient_name || 'The patient'} has {usd(credit)} in credit (wallet and check-in copay).
            {' '}Pay the {usd(postEraTotals(rc, 'bill').patientResponsibility)} patient responsibility from it, or leave the invoice open and keep the credit on the account?
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1 }}>
            <CustomButton variant="outline" onClick={() => setAskingCredit(null)} disabled={busy}>Cancel</CustomButton>
            <CustomButton variant="outline" onClick={() => void answerCredit(false)} disabled={busy}>Bill without Credit</CustomButton>
            <CustomButton onClick={() => void answerCredit(true)} loading={busy}>Pay from Credit</CustomButton>
          </Box>
        </CustomDialog>
      )}
    </Box>
  );
}

/** What the post leaves on the claim, from the ERA and the bill / write-off choice. */
function Totals({ control, rc }: { control: Control<PostEraValues>; rc: RemitClaim }) {
  const choice = useWatch({ control, name: 'patientResponsibility' });
  const totals = postEraTotals(rc, choice);
  const tiles: [string, number][] = [
    ['Charge', totals.charge],
    ['Allowed', totals.allowed],
    ['Ins Paid', totals.paid],
    ['Write-off', totals.writeOff],
    // Processed with the secondary, the PR amount is what moves onto the secondary claim.
    choice === 'secondary' ? ['To Secondary', totals.toSecondary] : ['Patient Responsibility', totals.patientResponsibility],
    ['Balance', totals.balance],
  ];
  return (
    <Box sx={{ ...cardSx, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(6, minmax(0, 1fr))' }, gap: 2 }}>
      {tiles.map(([label, value]) => (
        <Box key={label}>
          <Typography sx={{ ...secondaryTextSx, fontSize: 12 }}>{label}</Typography>
          <Typography sx={{ fontSize: 18, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{usd(value)}</Typography>
        </Box>
      ))}
    </Box>
  );
}

/**
 * Bill this ERA's patient responsibility (it goes on the patient's invoice) or write it off with a reason.
 * `secondary` (the option's supporting text) offers Process with Secondary when a secondary is in force; else
 * `noSecondary` (why not) shows the option disabled, with `onAddSecondary` opening the patient's Insurance Info.
 */
export function PatientShare({ control, secondary, noSecondary, onAddSecondary, eligibility, settled = false }: {
  control: Control<PostEraValues>;
  secondary?: string;
  /** Shown under the choices while Process with Secondary is picked: the secondary's eligibility check. */
  eligibility?: ReactNode;
  noSecondary?: string;
  onAddSecondary?: () => void;
  settled?: boolean;
}) {
  const choice = useWatch({ control, name: 'patientResponsibility' });
  return (
    <Box sx={cardSx}>
      <Typography sx={sectionTitleSx}>Patient Responsibility</Typography>
      {/* `settled`: the payer paid it all, so there is nothing to decide; the choices stay in view but cannot be used. */}
      {settled && (
        <Typography role="note" sx={{ ...mutedTextSx, mb: 1.5 }}>
          Paid completely: no patient responsibility is left to settle. Post the claim to apply the payment.
        </Typography>
      )}
      <Controller
        name="patientResponsibility"
        control={control}
        render={({ field }) => (
          <Box role="radiogroup" aria-label="Patient responsibility" sx={{ display: 'flex', flexWrap: 'wrap', gap: 3, mb: 1.5 }}>
            {secondary ? (
              <CustomRadio checked={!settled && field.value === 'secondary'} disabled={settled} value="secondary" label="Process with Secondary" supportingText={secondary} onChange={() => field.onChange('secondary')} />
            ) : !settled && noSecondary && (
              <Box sx={{ maxWidth: 420 }}>
                <CustomRadio checked={false} disabled value="secondary" label="Process with Secondary" supportingText={noSecondary} onChange={() => undefined} />
                {onAddSecondary && (
                  <CustomButton variant="text" size="sm" onClick={onAddSecondary}>Add Secondary Insurance</CustomButton>
                )}
              </Box>
            )}
            <CustomRadio checked={!settled && field.value === 'bill'} disabled={settled} value="bill" label="Bill the patient" supportingText="The PR amount goes on the patient's invoice." onChange={() => field.onChange('bill')} />
            <CustomRadio checked={!settled && field.value === 'write_off'} disabled={settled} value="write_off" label="Write off" supportingText="The PR amount is adjusted off; the patient is not billed." onChange={() => field.onChange('write_off')} />
          </Box>
        )}
      />
      {!settled && choice === 'secondary' && eligibility}
      {!settled && choice === 'write_off' && (
        <Box sx={{ maxWidth: 560 }}>
          <CustomLabel label={WRITE_OFF_REASON} isRequired />
          <RHFInput<PostEraValues> name="note" control={control} placeholder="e.g. Prompt-pay courtesy, hardship" maxLength={200} bgWhite />
        </Box>
      )}
    </Box>
  );
}
