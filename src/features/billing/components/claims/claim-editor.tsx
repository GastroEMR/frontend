import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, IconButton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import {
  CardSkeleton, ConfirmationPopUp, CustomButton, CustomCheckbox, CustomInput, CustomLabel, DataTable, DrawerFormFooter, LookupDeniedHint, MaterialSymbol,
  TruncatedText, type DataTableColumn,
} from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { US_STATE_NAME_BY_CODE } from '../../../../lib/us-states';
import type { ClaimDetail, ClaimDiagnosis, ClaimLine, ClaimWrite, ScrubProblem } from '../../../../sdk/schemas';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import PermissionGate from '../../../auth/components/permission-gate';
import { useLocationOptions, useProviderOptions } from '../../hooks/use-billing-lookups';
import { useClaimEditor, usePolicyOptions, useSubmitClaim } from '../../hooks/use-claims';
import { useBillingRefresh } from '../../hooks/use-payments';
import type { BackToState } from '../../hooks/use-back-to';
import {
  billingClaimsScrubPreviewCreate, useBillingClaimsCreate,
  useBillingClaimsVisitDraftRetrieve,
} from '../../../../sdk/billing-claims';
import { CareTypeCell, StatusChip } from '../billing-cells';
import { apiMessage, asStrings, money, numericCellSx } from '../billing-format';
import ClaimDiagnoses from './claim-diagnoses';
import { claimCreateSchema, claimEditorSchema, secondaryClaimEditorSchema, CONDITION_DATE_LABEL, fromClaim, hasCondition, lineTotal, MAX_POINTERS, perUnit, POINTER_LETTERS, problemsAt, toClaimPayload, type ClaimEditorValues } from './claim-editor-schema';
import {
  asideSx, errorTextSx, SCRUB_TONE, cardSx, collectedCardSx, factRowSx, fieldGridSx, moneyCellSx, moneyGridSx, moneyHeadSx, mutedTextSx, pageGridSx,
  sectionTitleSx, subSectionSx, subSectionTitleSx,
} from './claim-editor-styles';
import ClaimLines from './claim-lines';
import PrimaryEobEditor, { PrimaryClaimFacts } from './primary-eob-editor';
import ClaimActivityDrawer from './claim-activity-drawer';
import ClaimIssuesBox from './claim-issues';
import { issueSections, type IssueSection } from './claim-issues-data';
import { ScrubNotes, ScrubSummary } from './claim-scrub-notes';
import { CLAIM_STATUS_LABEL, CLAIM_STATUS_TONE, EDITABLE_STATUSES, policyLabel, primaryEob } from './claims-data';
import { PAPER_FORM_LABEL, paperFormFor } from './paper-claim/paper-claim-data';
import PaperClaimDialog from './paper-claim/paper-claim-dialog';
import { lineRemaining, transferredOf } from './transfer-to-patient-schema';

/** CMS-1500 box 22: what this claim is to the payer. */
const RESUBMISSION_LABEL: Record<string, string> = { '1': 'Original', '7': 'Replacement', '8': 'Void' };

/**
 * The claim editor (W7), a page of its own. The claim on the left as the
 * CMS-1500 reads it — Claim Other Details, Billing Details (service, providers,
 * payment), ICD and CPT codes, what the desk collected, the total and the note —
 * with the patient, policy and visit on the right (above it on a narrow screen).
 * Save sends the whole claim and the API re-scrubs it. Once the claim has gone
 * to the clearing house it is read-only — a change is a Correct from the list.
 */
export default function ClaimEditor({ uuid, onBack, onSaved, onError }: {
  uuid: string;
  /** Back to the Claims list. */
  onBack: () => void;
  /** A write went through — the page toasts the result. */
  onSaved: (message: string) => void;
  /** A write failed — the API's sentence. */
  onError: (message: string) => void;
}) {
  return <EditorBody key={uuid} uuid={uuid} onBack={onBack} onSaved={onSaved} onError={onError} />;
}

function EditorBody({ uuid, onBack, onSaved, onError }: {
  uuid: string;
  onBack: () => void;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}) {
  const { claim, isLoading, isError, save } = useClaimEditor(uuid);
  // Bumped by a save only: a note or an upload also refreshes the claim, and must not reset unsaved edits.
  const [formVersion, setFormVersion] = useState(0);
  // A claim opens to read; Edit swaps in the form, Save or Cancel swaps it back. Fix Errors (the list) opens it in Edit.
  const openInEdit = (useLocation().state as BackToState | null)?.edit === true;
  const [editing, setEditing] = useState(openInEdit);
  const [downloading, setDownloading] = useState(false);
  // Submit sits on the page once a save has scrubbed the claim clean (Ready to Submit), so it need not go back to the list.
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const submitClaim = useSubmitClaim(uuid);

  if (isLoading) return <><PageHeader onBack={onBack} /><CardSkeleton fields={8} /></>;
  if (isError || !claim) {
    return (
      <>
        <PageHeader onBack={onBack} />
        <Typography sx={mutedTextSx}>This claim could not be loaded. Go back to the claims list and try again.</Typography>
      </>
    );
  }

  return (
    <FlaggedSections.Provider value={issueSections(claim)}>
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <PageHeader
        claim={claim}
        editing={editing}
        onBack={onBack}
        onEdit={() => setEditing(true)}
        onDownload={() => setDownloading(true)}
        onSubmit={() => setConfirmingSubmit(true)}
      />
      <Box sx={pageGridSx}>
        <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <PostedLines claim={claim} />
            {/* Keyed on the save count: a save returns the re-scrubbed claim, and the form restarts from it. */}
            {editing ? (
            <ClaimForm
              key={formVersion}
              claim={claim}
              onCancel={() => setEditing(false)}
              onSubmit={async (values) => {
                const { data } = await save.mutateAsync({ uuid, data: toClaimPayload(values) });
                setFormVersion((version) => version + 1);
                setEditing(false);
                onSaved(data.status === 'scrub_error'
                  ? `Claim saved with ${data.error_count} scrub error(s).`
                  : `Claim saved — ${CLAIM_STATUS_LABEL[data.status]}.`);
              }}
            />
            ) : (
              <ClaimView claim={claim} />
            )}
          </Box>
        </Box>
        <ClaimContext claim={claim} />
      </Box>
      <ClaimActivityDrawer claim={claim} />
      {confirmingSubmit && (
        <ConfirmationPopUp
          open
          title="Submit to Clearing House?"
          message={`Send ${claim.claim_number ?? 'this claim'} totalling ${formatMoney(Number(claim.total_charge), { symbol: true })} to Claim.MD?`}
          confirmLabel="Submit"
          loading={submitClaim.isPending}
          onClose={() => setConfirmingSubmit(false)}
          onConfirm={async () => {
            try {
              const { data } = await submitClaim.mutateAsync({ data: { claims: [uuid], channel: 'edi' } });
              setConfirmingSubmit(false);
              onSaved(data.message);
            } catch (e) {
              setConfirmingSubmit(false);
              onError(apiMessage(e));
            }
          }}
        />
      )}
      {downloading && (
        <PaperClaimDialog
          claims={[{ uuid: claim.uuid, form: paperFormFor(claim.kind) }]}
          title={`${PAPER_FORM_LABEL[paperFormFor(claim.kind)]} — ${claim.claim_number ?? 'New claim'}`}
          fileName={`${claim.claim_number ?? 'claim'}-${paperFormFor(claim.kind)}`}
          onClose={() => setDownloading(false)}
        />
      )}
    </Box>
    </FlaggedSections.Provider>
  );
}

/** Back arrow and "View Claim (patient)" / "Edit Claim (patient)", with Download and Edit while viewing; stays put while the claim loads. */
function PageHeader({ claim, editing = false, creating = false, onBack, onEdit, onDownload, onSubmit }: {
  claim?: ClaimDetail;
  editing?: boolean;
  /** Create Claim: the preview has no real status or number yet. */
  creating?: boolean;
  onBack: () => void;
  onEdit?: () => void;
  onDownload?: () => void;
  onSubmit?: () => void;
}) {
  const ready = claim?.status === 'ready';
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
      <IconButton aria-label="Back to claims" onClick={onBack} sx={{ color: palette.text.primary, p: 0.75 }}>
        <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
      </IconButton>
      <Typography component="h1" sx={{ fontSize: { xs: 16, sm: 20 }, fontWeight: 600, color: palette.text.primary, minWidth: 0 }}>
        {creating ? 'Create' : editing ? 'Edit' : 'View'} Claim{claim ? ` (${claim.patient.name})` : ''}
      </Typography>
      {claim && (
        <>
          {!creating && <StatusChip label={CLAIM_STATUS_LABEL[claim.status]} tones={CLAIM_STATUS_TONE} />}
          {!creating && <Typography sx={mutedTextSx}>{claim.claim_number ?? 'New claim'}</Typography>}
          {!editing && (
            <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
              <PermissionGate permission="billing.generate_paper_claim">
                <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} onClick={onDownload}>Download</CustomButton>
              </PermissionGate>
              {EDITABLE_STATUSES.includes(claim.status) && (
                <PermissionGate permission="billing.edit_claim">
                  <CustomButton variant={ready ? 'outline' : 'primary'} icon={<MaterialSymbol name="edit" size={16} />} onClick={onEdit}>Edit</CustomButton>
                </PermissionGate>
              )}
              {/* Only a claim the scrub passed: a Scrub Error claim shows its errors and cannot be sent. */}
              {ready && (
                <PermissionGate permission="billing.submit_claim">
                  <CustomButton icon={<MaterialSymbol name="send" size={16} />} onClick={onSubmit}>Submit</CustomButton>
                </PermissionGate>
              )}
            </Box>
          )}
        </>
      )}
    </Box>
  );
}

/** The sections the claim's rejection / denial points at: outlined red until it is fixed. */
const FlaggedSections = createContext<ReadonlySet<IssueSection>>(new Set());

/** A section an issue can point at: its id is the "Go to" target, its outline red while flagged. */
function useSection(section?: IssueSection) {
  const flagged = useContext(FlaggedSections);
  const on = !!section && flagged.has(section);
  return {
    id: section,
    sx: { scrollMarginTop: 96, ...(on ? { borderColor: SCRUB_TONE.error.border, boxShadow: `inset 3px 0 0 ${SCRUB_TONE.error.text}` } : {}) },
    flagged: on,
  };
}

/** "Needs fix" beside a flagged section's title. */
function NeedsFix() {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, ml: 1, px: 0.75, py: 0.125, borderRadius: '6px', fontSize: 11.5, fontWeight: 700, color: SCRUB_TONE.error.text, backgroundColor: SCRUB_TONE.error.fill, border: `1px solid ${SCRUB_TONE.error.border}`, verticalAlign: 'middle' }}>
      <MaterialSymbol name="error" size={13} />Needs fix
    </Box>
  );
}

/** One bordered section of the page; with `collapsible`, its title row folds it away. */
function Card({ title, action, collapsible = false, section, children }: {
  title?: string;
  action?: ReactNode;
  collapsible?: boolean;
  section?: IssueSection;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const mark = useSection(section);
  return (
    <Box component="section" id={mark.id} sx={{ ...cardSx, ...mark.sx }}>
      {!title && mark.flagged && <Box sx={{ mb: 1 }}><NeedsFix /></Box>}
      {title && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: open ? 1.5 : 0 }}>
          <Typography component="h2" sx={{ ...sectionTitleSx, mb: 0 }}>{title}{mark.flagged && <NeedsFix />}</Typography>
          {action}
          {collapsible && (
            <IconButton
              size="small"
              aria-label={`${open ? 'Collapse' : 'Expand'} ${title}`}
              aria-expanded={open}
              onClick={() => setOpen((now) => !now)}
              sx={{ transform: open ? 'rotate(180deg)' : 'none' }}
            >
              <MaterialSymbol name="keyboard_arrow_down" size={20} />
            </IconButton>
          )}
        </Box>
      )}
      <Box sx={{ display: open ? 'block' : 'none' }}>{children}</Box>
    </Box>
  );
}

/**
 * A secondary claim's Primary Payer (EOB): what the primary's posted ERA paid and adjusted on each line, and
 * the patient responsibility (PR) it left — the balance this claim bills the secondary for. Read only: it is
 * carried from the primary's EOB and sent to the payer as the claim's coordination-of-benefits data.
 */
function PrimaryEobCard({ claim }: { claim: ClaimDetail }) {
  const { rows, totals } = primaryEob(claim.lines, claim.primary_claim?.era_lines ?? []);
  type Row = (typeof rows)[number];
  const right = { align: 'right' as const, cellSx: numericCellSx };
  const columns: DataTableColumn<Row>[] = [
    { id: 'n', label: '#', width: 44, render: (_, index) => index + 1 },
    { id: 'code', label: 'CPT Code', width: 100, render: (r) => <strong>{r.code}</strong> },
    { id: 'primary', label: 'Billed on Primary ($)', width: 170, ...right, render: (r) => (r.billedOnPrimary === null ? '—' : formatMoney(r.billedOnPrimary)) },
    {
      id: 'notSent', label: 'Not Sent ($)', width: 150, ...right,
      render: (r) => (r.notSent ? <Box component="span" title={r.notSentText}>{formatMoney(r.notSent)} <Typography component="span" sx={{ ...mutedTextSx, fontSize: 12 }}>{r.notSentText.split(' ')[0]}</Typography></Box> : '—'),
    },
    { id: 'charge', label: 'Raised to Secondary ($)', width: 190, ...right, render: (r) => <strong>{formatMoney(r.charge)}</strong> },
    { id: 'paid', label: 'Primary Paid ($)', width: 150, ...right, render: (r) => formatMoney(r.paid) },
    { id: 'adjusted', label: 'Other Adjusted ($)', width: 160, ...right, render: (r) => formatMoney(r.adjusted) },
    { id: 'pr', label: 'Patient Resp. ($)', width: 150, ...right, render: (r) => formatMoney(r.patientResponsibility) },
    { id: 'billed', label: 'Balance to Secondary ($)', width: 200, ...right, render: (r) => <strong>{formatMoney(r.billedToSecondary)}</strong> },
    { id: 'reasons', label: 'Adjustments Sent', width: 220, render: (r) => r.reasons || '—' },
  ];
  const paidOn = claim.lines.map((line) => line.primary_paid_date).find(Boolean);
  const tiles: [string, number][] = [
    ['Billed on primary', totals.billedOnPrimary],
    ['Not sent (CO-45)', totals.notSent],
    ['Raised to secondary', totals.charge],
    ['Primary paid', totals.paid],
    ['Balance to secondary', totals.billedToSecondary],
  ];
  return (
    <Card title="Primary Payer (EOB)" collapsible>
      {claim.primary_claim && <PrimaryClaimFacts primary={claim.primary_claim} claim={claim} />}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(5, minmax(0, 1fr))' }, gap: 2, mb: 1.5 }}>
        {tiles.map(([label, value]) => (
          <Box key={label}>
            <Typography sx={{ ...mutedTextSx, fontSize: 12 }}>{label}</Typography>
            <Typography sx={{ fontSize: 16, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatMoney(value, { symbol: true })}</Typography>
          </Box>
        ))}
      </Box>
      <Typography sx={{ ...mutedTextSx, mb: 1.5 }}>
        {rows.length} code(s) raised to the secondary, from the primary payer's posted ERA{paidOn ? ` (paid ${formatDate(paidOn)})` : ''}.
        Each code is billed at the primary's charge less what is not sent (CO-45); what the primary paid and adjusted goes with it as
        coordination of benefits, and the secondary pays toward the balance.
      </Typography>
      <DataTable<Row> ariaLabel="Primary payer EOB" columns={columns} rows={rows} getRowKey={(r) => r.uuid} minWidth={1540} />
    </Card>
  );
}

/** A block inside Billing Details: its title on a tinted bar, the fields on white below. */
function SubSection({ title, section, children }: { title: string; section?: IssueSection; children: ReactNode }) {
  const mark = useSection(section);
  return (
    <Box id={mark.id} sx={{ ...subSectionSx, ...mark.sx }}>
      <Typography component="h3" sx={subSectionTitleSx}>{title}{mark.flagged && <NeedsFix />}</Typography>
      <Box sx={{ p: { xs: 1.5, sm: 2 } }}>{children}</Box>
    </Box>
  );
}

/** A labelled value the claim carries but this page does not edit, drawn like the inputs beside it. */
function ReadField({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <CustomLabel label={label} />
      <CustomInput name={label} placeholder="—" value={value || '—'} onChange={() => undefined} disableField bgWhite />
    </Box>
  );
}

/** Label left, value right — the sidebar's rows. */
function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box sx={factRowSx}>
      <Typography component="span" sx={{ ...mutedTextSx, flexShrink: 0 }}>{label}</Typography>
      <Typography component="span" sx={{ fontSize: 14, textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere' }}>{value || '—'}</Typography>
    </Box>
  );
}

/** A sidebar card: icon and title over a rule, an optional link on the right. */
function SideCard({ icon, title, action, section, children }: { icon: ReactNode; title: string; action?: ReactNode; section?: IssueSection; children: ReactNode }) {
  const mark = useSection(section);
  return (
    <Box component="section" id={mark.id} sx={{ ...cardSx, mb: 0, p: 0, ...mark.sx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.5, borderBottom: `1px solid ${palette.neutral['10']}` }}>
        {icon}
        <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, flex: 1 }}>{title}{mark.flagged && <NeedsFix />}</Typography>
        {action}
      </Box>
      <Box sx={{ px: 2, py: 1 }}>{children}</Box>
    </Box>
  );
}

/** The claim keeps the 2-letter code Claim.MD takes; the list shows the name. */
const STATE_ITEMS = Object.entries(US_STATE_NAME_BY_CODE)
  .sort(([, a], [, b]) => a.localeCompare(b))
  .map(([code, name]) => ({ value: code, label: `${name} (${code})` }));

const COVERAGE_LABEL: Record<string, string> = { PRIMARY: 'Primary', SECONDARY: 'Secondary', TERTIARY: 'Tertiary' };

/** Patient, policy and visit: what the biller checks the claim against. */
function ClaimContext({ claim }: { claim: ClaimDetail }) {
  return (
    <Box component="aside" sx={asideSx}>
      <SideCard
        icon={<MaterialSymbol name="person" size={18} />}
        title="Patient Details"
        section="claim-patient"
      >
        <Fact label="Patient MRN" value={claim.patient.mrn} />
        <Fact label="Name" value={claim.patient.name} />
        <Fact label="Gender" value={claim.patient.sex} />
        <Fact label="DOB" value={claim.patient.dob ? formatDate(claim.patient.dob) : null} />
      </SideCard>
      <SideCard icon={<ShieldOutlinedIcon sx={{ fontSize: 18 }} />} title="Insurance Details" section="claim-insurance">
        {/* Every policy on the profile, primary first; the one this claim bills is marked. */}
        {claim.patient_policies.map((policy, index) => (
          <Box key={policy.uuid} sx={index ? { borderTop: `1px solid ${palette.stroke['02']}`, mt: 1, pt: 1 } : undefined}>
            <Typography sx={{ fontSize: 13, fontWeight: 600, mb: 0.5 }}>
              {COVERAGE_LABEL[policy.coverage_order] ?? policy.coverage_order}{policy.uuid === claim.insurance.uuid ? ' · billed on this claim' : ''}
            </Typography>
            <Fact label="Insurance Name" value={policy.payer_name} />
            <Fact label="Payer ID" value={policy.payer_id} />
            <Fact label="Member ID" value={policy.member_id} />
            <Fact label="Group Number" value={policy.group_number} />
            <Fact label="Subscriber" value={policy.subscriber_name} />
            <Fact label="Relationship" value={policy.relationship} />
            <Fact label="Effective" value={policy.effective_start || policy.effective_end
              ? `${policy.effective_start ? formatDate(policy.effective_start) : 'Open'} – ${policy.effective_end ? formatDate(policy.effective_end) : 'Open'}` : null} />
          </Box>
        ))}
        {!claim.patient_policies.length && (
          <>
            <Fact label="Insurance Type" value={claim.insurance.coverage_order} />
            <Fact label="Insurance Name" value={claim.insurance.payer_name || claim.payer_name} />
            <Fact label="Payer ID" value={claim.payerid} />
            <Fact label="Member ID" value={claim.insurance.member_id} />
          </>
        )}
      </SideCard>
      <SideCard icon={<MaterialSymbol name="calendar_month" size={18} />} title="Appointment Details">
        <Fact label="Provider" value={claim.rendering_provider?.name ?? claim.rendering_provider_name} />
        <Fact label="Care Type" value={<CareTypeCell careType={claim.care_type} />} />
        <Fact label="Appointment Type" value={claim.appointment_type?.name} />
        <Fact label="Date of Service" value={formatDate(claim.service_date)} />
        <Fact label="Location" value={claim.service_location?.name} />
      </SideCard>
    </Box>
  );
}

/** Copay, coinsurance and deductible the desk collected for the visit. */
function CollectedCard({ claim }: { claim: ClaimDetail }) {
  const { copay, coinsurance, deductible } = claim.collected;
  return (
    <Box sx={collectedCardSx}>
      {([['Co-pay Collected', copay], ['Co-insurance Collected', coinsurance], ['Deductible Collected', deductible]] as const).map(([label, amount]) => (
        <Box key={label}>
          <Typography sx={mutedTextSx}>{label}</Typography>
          <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{money(amount, { symbol: true })}</Typography>
        </Box>
      ))}
    </Box>
  );
}

/** What the payer did with each line, once a remit is posted — and what has moved to the patient since. */
function PostedLines({ claim }: { claim: ClaimDetail }) {
  const posted = claim.lines.some((line) => Number(line.paid) || Number(line.adjusted) || Number(line.patient_responsibility) || transferredOf(line));
  if (!posted) return null;
  const grid = moneyGridSx('1.6fr repeat(6, 1fr)');
  const num = moneyCellSx;
  return (
    <Card title="Posted Amounts" collapsible>
      <Box sx={{ overflowX: 'auto' }}>
        <Box sx={{ minWidth: 620 }}>
          <Box sx={grid}>
            {['Line', 'Charge', 'Paid', 'Adjusted', 'Patient Resp.', 'Transferred', 'Remaining'].map((label, index) => (
              <Typography key={label} sx={{ ...moneyHeadSx, textAlign: index ? 'right' : 'left' }}>{label}</Typography>
            ))}
          </Box>
          {claim.lines.map((line) => (
            <Box key={line.uuid} sx={grid}>
              <Typography sx={{ fontSize: 13 }}>{line.line_number}. {line.procedure_code}</Typography>
              <Typography sx={num}>{money(line.charge)}</Typography>
              <Typography sx={num}>{money(line.paid)}</Typography>
              <Typography sx={num}>{money(line.adjusted)}</Typography>
              <Typography sx={num}>{money(line.patient_responsibility)}</Typography>
              <Typography sx={num}>{money(String(transferredOf(line)))}</Typography>
              <Typography sx={num}>{money(String(lineRemaining(line)))}</Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Card>
  );
}

/** A label over its value as plain text — how the claim reads before Edit. */
function ViewField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ ...mutedTextSx, fontSize: 12, mb: 0.25 }}>{label}</Typography>
      <Typography component="div" sx={{ fontSize: 14, fontWeight: 500, overflowWrap: 'anywhere' }}>{value || '—'}</Typography>
    </Box>
  );
}

/** "A, C" — a line's pointers as the letters of the ICD table. */
const pointerLetters = (pointers: unknown) =>
  (Array.isArray(pointers) ? pointers : []).map((n) => POINTER_LETTERS[Number(n) - 1]).filter(Boolean).join(', ');

/** The claim read-only, in the same sections as the form: what the biller checks before choosing Edit. */
function ClaimView({ claim }: { claim: ClaimDetail }) {
  const conditions = [
    claim.employment_related && 'Employment',
    claim.auto_accident && `Auto accident${claim.auto_accident_state ? ` (${claim.auto_accident_state})` : ''}`,
    claim.other_accident && 'Other accident',
  ].filter(Boolean).join(', ') || 'None';
  const grid4 = { ...fieldGridSx(4), mb: 0 };

  const icdColumns: DataTableColumn<ClaimDiagnosis>[] = [
    { id: 'pointer', label: 'Pointer', width: 72, render: (_, index) => <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{POINTER_LETTERS[index]}</Typography> },
    { id: 'code', label: 'ICD Code', width: 140, render: (row) => <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{row.code}</Typography> },
    { id: 'description', label: 'Description', render: (row) => <TruncatedText text={row.description} sx={{ fontSize: 14 }} /> },
  ];
  const cptColumns: DataTableColumn<ClaimLine>[] = [
    {
      id: 'code',
      label: 'CPT Code',
      width: 100,
      render: (row) => (
        <Box>
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{row.procedure_code}</Typography>
          <Typography sx={{ ...mutedTextSx, fontSize: 12 }}>{(Array.isArray(row.diagnosis_pointers) ? row.diagnosis_pointers.length : 0)}/{MAX_POINTERS} Dx</Typography>
        </Box>
      ),
    },
    {
      id: 'description',
      label: 'Description',
      width: 260,
      render: (row) => (
        <Box sx={{ width: { xs: 200, md: 260 }, maxWidth: '100%' }}>
          <TruncatedText text={row.procedure_description} sx={{ fontSize: 14 }} />
          {row.ndc_code && <Typography sx={{ ...mutedTextSx, fontSize: 12 }}>NDC {row.ndc_code}</Typography>}
        </Box>
      ),
    },
    { id: 'modifier', label: 'Modifier', render: (row) => asStrings(row.modifiers).join(' · ') || '—' },
    { id: 'pointer', label: 'Diagnosis Pointer', render: (row) => pointerLetters(row.diagnosis_pointers) || '—' },
    { id: 'billed', label: 'Billed Amount', render: (row) => money(perUnit(row.charge, row.units), { symbol: true }) },
    { id: 'units', label: 'Qty/ Min', render: (row) => Number(row.units) },
    { id: 'total', label: 'Total', render: (row) => money(row.charge, { symbol: true }) },
  ];

  return (
    <>
      <ClaimIssuesBox claim={claim} />
      <ScrubSummary problems={claim.scrub_errors} />
      <Card title="Claim - Other Details" collapsible section="claim-other">
        <Box sx={fieldGridSx(4)}>
          <ViewField label="Resubmission Code" value={RESUBMISSION_LABEL[claim.frequency_code] ?? claim.frequency_code} />
          <ViewField label="DCN / ICN" value={claim.payer_claim_number} />
          <ViewField label="Original Claim" value={claim.original_claim} />
          <ViewField label="Condition Related To" value={conditions} />
          {claim.condition_date && <ViewField label={CONDITION_DATE_LABEL} value={formatDate(claim.condition_date)} />}
        </Box>
      </Card>
      <Card title="Billing Details" collapsible>
        <SubSection title="Service Details" section="claim-service">
          <Box sx={grid4}>
            <ViewField label="Service Location" value={claim.service_location?.name} />
            <ViewField label="Place of Service" value={claim.lines[0]?.place_of_service} />
            <ViewField label="Date of Service" value={formatDate(claim.service_date)} />
            <ViewField label="Prior Authorization" value={claim.prior_authorization} />
          </Box>
        </SubSection>
        <SubSection title="Provider Details" section="claim-providers">
          <Box sx={grid4}>
            <ViewField label="Billing Provider" value={claim.billing_practice.name} />
            <ViewField label="NPI Number" value={claim.billing_practice.group_npi} />
            <ViewField label="Referring Provider" value={claim.referring_provider_name} />
            <ViewField label="NPI Number" value={claim.referring_provider_npi} />
            <ViewField label="Rendering Provider" value={claim.rendering_provider?.name ?? claim.rendering_provider_name} />
            <ViewField label="NPI Number" value={claim.rendering_provider?.npi} />
            <ViewField label="Ordering Provider" value={claim.ordering_provider?.name} />
            <ViewField label="NPI Number" value={claim.ordering_provider?.npi} />
          </Box>
        </SubSection>
        <SubSection title="Payment Details">
          <Box sx={{ ...fieldGridSx(2), mb: 0 }}>
            <ViewField label="Payment Method" value="Insurance" />
            <ViewField
              label="Insurance Name"
              value={policyLabel({ ...claim.insurance, payer_name: claim.insurance.payer_name || claim.payer_name })}
            />
            <ViewField label="Plan" value={claim.insurance.insurance_plan} />
          </Box>
        </SubSection>
      </Card>
      <Card title={`ICD Code (${claim.diagnoses.length})`} section="claim-icd">
        <DataTable<ClaimDiagnosis> columns={icdColumns} rows={[...claim.diagnoses]} getRowKey={(row) => row.code_uuid} minWidth={480} ariaLabel="ICD codes" />
      </Card>
      <Card title="CPT Code" section="claim-cpt">
        <DataTable<ClaimLine> columns={cptColumns} rows={[...claim.lines]} getRowKey={(row) => row.uuid} minWidth={760} ariaLabel="CPT codes" />
      </Card>
      {/* A secondary bills the full charges; what the primary paid and adjusted (COB) shows here, as on the Edit form. */}
      {claim.payer_order === 'secondary' && <PrimaryEobCard claim={claim} />}
      <CollectedCard claim={claim} />
      <Box sx={{ ...cardSx, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
        <Typography sx={mutedTextSx}>Total Charges — Procedural Charges ($)</Typography>
        <Typography sx={{ fontSize: 20, fontWeight: 600 }}>{money(claim.total_charge)}</Typography>
      </Box>
      <Card title="Internal Billing Note">
        <Typography sx={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{claim.notes || '—'}</Typography>
      </Card>
    </>
  );
}

function ClaimForm({ claim, onCancel, onSubmit, creating = false }: {
  claim: ClaimDetail;
  onCancel: () => void;
  onSubmit: (values: ClaimEditorValues) => Promise<void>;
  /** Create Claim: nothing exists until Save, which needs an ICD and a CPT code. */
  creating?: boolean;
}) {
  const readOnly = !EDITABLE_STATUSES.includes(claim.status);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { control, handleSubmit, setValue, getValues, formState: { isSubmitting, errors } } = useForm<ClaimEditorValues>({
    // A secondary claim's COB is checked with it: every line must balance before it saves.
    resolver: zodResolver(creating ? claimCreateSchema : claim.payer_order === 'secondary' ? secondaryClaimEditorSchema : claimEditorSchema),
    defaultValues: fromClaim(claim),
    mode: 'onTouched',
  });
  const values = useWatch({ control }) as ClaimEditorValues;
  const lines = values.lines;
  const total = (lines ?? []).reduce((sum, line) => sum + lineTotal(line), 0);
  const problems = useLiveScrub(claim, toClaimPayload(values), creating || readOnly);

  const submit = handleSubmit(async (values) => {
    setSaveError(null);
    try {
      await onSubmit(values);
    } catch (e) {
      setSaveError(apiMessage(e));
    }
  });

  /** A removed diagnosis drops out of every line's pointers. */
  const unpoint = (uuid: string) => {
    getValues('lines').forEach((line, index) => {
      if (line.pointers.includes(uuid)) setValue(`lines.${index}.pointers`, line.pointers.filter((p) => p !== uuid));
    });
  };

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <Box sx={{ flex: 1 }}>
        {readOnly && (
          <Typography role="note" sx={{ ...mutedTextSx, mb: 2 }}>
            This claim has gone to the clearing house and can no longer be edited. Use Correct or Void from the claims list.
          </Typography>
        )}
        {!creating && <ClaimIssuesBox claim={claim} />}
        <ScrubSummary problems={problems} />
        <OtherDetails control={control} claim={claim} readOnly={readOnly} problems={problems} />
        <BillingDetails control={control} claim={claim} readOnly={readOnly} problems={problems} />
        <Card section="claim-icd">
          <ClaimDiagnoses control={control} readOnly={readOnly} problems={problems} onRemoved={unpoint} />
          {errors.diagnoses?.message && <Typography role="alert" sx={errorTextSx}>{errors.diagnoses.message}</Typography>}
        </Card>
        <Card section="claim-cpt">
          <ClaimLines
            control={control}
            getValues={getValues}
            readOnly={readOnly}
            problems={problems}
            kind={claim.kind}
            includesFacilityFee={claim.includes_facility_fee}
            serviceDate={claim.service_date}
          />
          {errors.lines?.message && <Typography role="alert" sx={errorTextSx}>{errors.lines.message}</Typography>}
        </Card>
        {claim.payer_order === 'secondary' && (readOnly ? <PrimaryEobCard claim={claim} /> : (
          <Card title="Primary Payer (EOB)" collapsible>
            <PrimaryEobEditor control={control} claim={claim} setValue={setValue} getValues={getValues} />
          </Card>
        ))}
        <CollectedCard claim={claim} />
        <Box sx={{ ...cardSx, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
          <Typography sx={mutedTextSx}>Total Charges — Procedural Charges ($)</Typography>
          <Typography sx={{ fontSize: 20, fontWeight: 600 }}>{money(String(total))}</Typography>
        </Box>
        <Card title="Internal Billing Note">
          <RHFTextArea<ClaimEditorValues> name="notes" control={control} placeholder="Notes for the billing team" minRow={3} isDisabled={readOnly} ariaLabel="Internal Billing Note" />
        </Card>
      </Box>
      {!readOnly && (
        <DrawerFormFooter error={saveError} isSaving={isSubmitting} saveLabel={creating ? 'Create Claim' : 'Save & Scrub'} onCancel={onCancel} sticky />
      )}
    </Box>
  );
}

/**
 * The scrub's problems for the form as it stands: the claim's last scrub (what Save & Scrub or Submit found), less
 * whatever the edits have since fixed — a moment after each edit the API scrubs the form without saving, so a fixed
 * error drops off before Save & Scrub. A problem the edits themselves bring in (ticking Employment before its date
 * is typed) is not shown yet: it is reported when the claim is next saved and scrubbed, not while it is being filled.
 * A body the API refuses (a half-typed line) keeps the last list. Off for Create Claim (nothing to scrub yet) and a
 * locked claim.
 */
function useLiveScrub(claim: ClaimDetail, payload: ClaimWrite, off: boolean) {
  const saved = claim.scrub_errors;
  const [preview, setPreview] = useState<readonly ScrubProblem[] | null>(null);
  const body = useDebouncedValue(JSON.stringify(payload), 500);
  useEffect(() => {
    if (off) return undefined;
    const request = new AbortController();
    billingClaimsScrubPreviewCreate(claim.uuid, JSON.parse(body) as ClaimWrite, { signal: request.signal })
      .then(({ data }) => setPreview(data))
      .catch(() => undefined);
    return () => request.abort();
  }, [claim.uuid, body, off]);
  if (!preview) return saved;
  const stillThere = new Set(preview.map(problemKey));
  return saved.filter((problem) => stillThere.has(problemKey(problem)));
}

const problemKey = (problem: ScrubProblem) => `${problem.field}\u0000${problem.message}`;

interface SectionProps {
  control: Control<ClaimEditorValues>;
  claim: ClaimDetail;
  readOnly: boolean;
  problems: readonly ScrubProblem[];
}

/** Box 22 and box 10: what the claim is to the payer, and what the condition relates to. */
function OtherDetails({ control, claim, readOnly, problems }: SectionProps) {
  const [employment, autoAccident, otherAccident] = useWatch({ control, name: ['employmentRelated', 'autoAccident', 'otherAccident'] });
  const related = hasCondition({ employmentRelated: employment, autoAccident, otherAccident });
  return (
    <Card title="Claim - Other Details" collapsible section="claim-other">
      <Box sx={fieldGridSx(3)}>
        <ReadField label="Resubmission Code" value={RESUBMISSION_LABEL[claim.frequency_code] ?? claim.frequency_code} />
        <Box>
          <CustomLabel label="DCN / ICN" />
          <RHFInput<ClaimEditorValues> name="payerClaimNumber" control={control} placeholder="Payer ICN (corrections and voids)" maxLength={32} disableField={readOnly} bgWhite />
          <ScrubNotes problems={problemsAt(problems, 'payer_claim_number')} />
        </Box>
        <ReadField label="Original Claim" value={claim.original_claim} />
      </Box>
      <CustomLabel label="Condition Related To" />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 3 }}>
        {([['employmentRelated', 'Employment'], ['autoAccident', 'Auto accident'], ['otherAccident', 'Other accident']] as const).map(([name, label]) => (
          <Controller
            key={name}
            name={name}
            control={control}
            render={({ field }) => <CustomCheckbox label={label} checked={field.value} disabled={readOnly} onChange={field.onChange} />}
          />
        ))}
      </Box>
      {/* Their own row under the boxes, so an error message sits under its field and moves nothing else. */}
      {related && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 1.5 }}>
          {/* Box 14: when the illness / injury began — the accident date. Sent to Claim.MD as `cond_date`. */}
          <Box sx={{ width: { xs: '100%', sm: 280 } }}>
            <CustomLabel label={CONDITION_DATE_LABEL} isRequired />
            <RHFDatePicker<ClaimEditorValues> name="conditionDate" control={control} disabled={readOnly} disableFuture bgWhite />
            <ScrubNotes problems={problemsAt(problems, 'condition_date')} />
          </Box>
          {autoAccident && (
            <Box sx={{ width: { xs: '100%', sm: 280 } }}>
              <CustomLabel label="Accident State" isRequired />
              <RHFSelect<ClaimEditorValues> name="autoAccidentState" control={control} placeholder="Select" items={STATE_ITEMS} searchable isDisabled={readOnly} enableDeselect bgWhite />
              <ScrubNotes problems={problemsAt(problems, 'auto_accident_state')} />
            </Box>
          )}
        </Box>
      )}
    </Card>
  );
}

/** Service, providers and payment — the claim header, each in its own highlighted block. */
function BillingDetails({ control, claim, readOnly, problems }: SectionProps) {
  const policies = usePolicyOptions(claim.patient.uuid);
  const providers = useProviderOptions();
  const locations = useLocationOptions();
  const [rendering, ordering, firstPos] = useWatch({ control, name: ['renderingProvider', 'orderingProvider', 'lines.0.pos'] });

  // The claim's own picks stay selectable even when a lookup is refused or truncated.
  const policyItems = withCurrent(policies.options, { uuid: claim.insurance.uuid, name: policyLabel(claim.insurance) });
  // The plan of the policy picked above (the claim's own until another is chosen).
  const pickedPolicy = useWatch({ control, name: 'insurance' });
  const plan = claim.patient_policies.find((policy) => policy.uuid === pickedPolicy)?.insurance_plan
    ?? (pickedPolicy === claim.insurance.uuid ? claim.insurance.insurance_plan : '');
  const providerOptions = providers.options.map((o) => ({ value: o.key, label: o.value }));
  const providerItems = withCurrent(providerOptions, claim.rendering_provider);
  const orderingItems = withCurrent(providerOptions, claim.ordering_provider);
  const locationItems = withCurrent(locations.options.map((o) => ({ value: o.key, label: o.value })), claim.service_location);
  // The NPI the claim carries for a provider; a newly picked one is stamped by the save.
  // The picked provider's NPI from the directory; the claim's stored one while it is still the saved pick.
  const npiOf = (picked: string, saved: { uuid: string; npi: string } | null) =>
    (saved && picked === saved.uuid ? saved.npi : picked ? providers.npiOf(picked) : '');

  return (
    <Card title="Billing Details" collapsible>
      <SubSection title="Service Details" section="claim-service">
        <Box sx={{ ...fieldGridSx(4), mb: 0 }}>
          <Box>
            <CustomLabel label="Service Location" />
            <RHFSelect<ClaimEditorValues> name="serviceLocation" control={control} placeholder="Select" items={locationItems} isDisabled={readOnly} enableDeselect bgWhite />
            {locations.denied && <LookupDeniedHint thing="the location list" />}
            <ScrubNotes problems={problemsAt(problems, 'service_location')} />
          </Box>
          <ReadField label="Place of Service" value={firstPos ?? ''} />
          <Box>
            <CustomLabel label="Date of Service" isRequired />
            <RHFDatePicker<ClaimEditorValues> name="serviceDate" control={control} disabled={readOnly} disableFuture bgWhite />
          </Box>
          <Box>
            <CustomLabel label="Prior Authorization" />
            <RHFInput<ClaimEditorValues> name="priorAuthorization" control={control} placeholder="Authorization number" maxLength={64} disableField={readOnly} bgWhite />
          </Box>
        </Box>
      </SubSection>

      <SubSection title="Provider Details" section="claim-providers">
        <Box sx={{ ...fieldGridSx(4), mb: 0 }}>
          <ReadField label="Billing Provider" value={claim.billing_practice.name} />
          <ReadField label="NPI Number" value={claim.billing_practice.group_npi} />
          <Box>
            <CustomLabel label="Referring Provider" />
            <RHFInput<ClaimEditorValues> name="referringProvider" control={control} placeholder="First Last" maxLength={60} disableField={readOnly} bgWhite />
            <ScrubNotes problems={problemsAt(problems, 'referring_provider')} />
          </Box>
          <Box>
            <CustomLabel label="NPI Number" />
            <RHFInput<ClaimEditorValues> name="referringNpi" control={control} placeholder="10-digit NPI" maxLength={10} ariaLabel="Referring Provider NPI" disableField={readOnly} bgWhite />
          </Box>
          <Box>
            <CustomLabel label="Rendering Provider" />
            <RHFSelect<ClaimEditorValues> name="renderingProvider" control={control} placeholder="Select" items={providerItems} isDisabled={readOnly} enableDeselect bgWhite />
            {providers.denied && <LookupDeniedHint thing="the provider list" />}
            <ScrubNotes problems={problemsAt(problems, 'rendering_provider')} />
          </Box>
          <ReadField label="NPI Number" value={npiOf(rendering, claim.rendering_provider)} />
          <Box>
            <CustomLabel label="Ordering Provider" />
            <RHFSelect<ClaimEditorValues> name="orderingProvider" control={control} placeholder="Select" items={orderingItems} isDisabled={readOnly} enableDeselect bgWhite />
          </Box>
          <ReadField label="NPI Number" value={npiOf(ordering, claim.ordering_provider)} />
        </Box>
      </SubSection>

      <SubSection title="Payment Details">
        <Box sx={{ ...fieldGridSx(2), mb: 0 }}>
          <ReadField label="Payment Method" value="Insurance" />
          <Box>
            <CustomLabel label="Insurance Name" isRequired />
            <RHFSelect<ClaimEditorValues> name="insurance" control={control} placeholder="Select" items={policyItems} isDisabled={readOnly} bgWhite />
            {policies.denied && <LookupDeniedHint thing="the patient's policies" />}
            <ScrubNotes problems={[...problemsAt(problems, 'insurance'), ...problemsAt(problems, 'payer')]} />
          </Box>
          <ReadField label="Plan" value={plan} />
        </Box>
      </SubSection>
    </Card>
  );
}

/** A select's items with the claim's current pick kept in, so a truncated or refused lookup still names it. */
function withCurrent(items: { value: string; label: string }[], current: { uuid: string; name: string } | null) {
  return !current || items.some((item) => item.value === current.uuid) ? items : [{ value: current.uuid, label: current.name }, ...items];
}

/**
 * Create Claim — Generate Claim's screen: the visit's claim previewed in the form (nothing is billed yet),
 * created on Save with at least one ICD and one CPT code; then it opens as a claim of its own.
 */
export function ClaimCreator({ appointment, onBack, onCreated }: {
  appointment: string;
  onBack: () => void;
  onCreated: (uuid: string, message: string) => void;
}) {
  const query = useBillingClaimsVisitDraftRetrieve({ appointment }, { query: { gcTime: 0, staleTime: 0, retry: false } });
  // A claim can raise the visit's patient invoice too, so the chart's ledger, invoices and claims refresh with it.
  const create = useBillingClaimsCreate({ mutation: { onSuccess: useBillingRefresh() } });
  const claim = query.data?.data;

  if (query.isLoading) return <><PageHeader creating onBack={onBack} /><CardSkeleton fields={8} /></>;
  if (!claim) {
    return (
      <>
        <PageHeader creating onBack={onBack} />
        <Typography role="alert" sx={mutedTextSx}>{query.error ? apiMessage(query.error) : 'This visit could not be loaded.'}</Typography>
      </>
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <PageHeader claim={claim} creating editing onBack={onBack} />
      <Box sx={pageGridSx}>
        <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <ClaimForm
            creating
            claim={claim}
            onCancel={onBack}
            onSubmit={async (values) => {
              const { data } = await create.mutateAsync({ data: { appointment, claim: toClaimPayload(values) } });
              onCreated(data[0].uuid, `${data.map((row) => row.claim_number ?? 'Claim').join(', ')} created.`);
            }}
          />
        </Box>
        <ClaimContext claim={claim} />
      </Box>
    </Box>
  );
}
