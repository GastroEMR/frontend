import { useEffect, useState, type ReactNode } from 'react';
import {
  Controller, useFieldArray, useForm, useWatch, type Control, type UseFieldArrayAppend, type UseFieldArrayRemove, type UseFormSetValue,
} from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import {
  CardSkeleton, CustomAutoComplete, CustomButton, CustomInput, CustomLabel, LookupDeniedHint, MaterialSymbol, CustomMultiAutoComplete,
} from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { CancelledAppointment, InvoiceDetail, VisitBilling, VisitInvoiceDrafts } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useCodeSearch, useProviderOptions } from '../../hooks/use-billing-lookups';
import {
  useBillableVisits, useInvoiceActions, useInvoiceDetail, usePatientPick, useVisitBilling, useVisitInvoiceDraft,
} from '../../hooks/use-invoices';
import { useCancelledAppointment } from '../../hooks/use-cancelled-appointments';
import { apiMessage, DASH, money } from '../billing-format';
import { hasProviderRoles, INVOICE_TYPE_LABEL, linesPaidFor, MANUAL_INVOICE_TYPES } from './invoice-data';
import {
  asideSx, avatarDotSx, dueHeroSx, pageGridSx, pageHeadSx, pageTitleSx, patientStripSx, stepBadgeSx, stepsSx,
} from './invoice-page-styles';
import {
  emptyLine, fromCancelled, fromInvoice, fromVisitBilling, fromVisitDraft, toInvoiceLines, invoiceHeadSchema, invoiceSchema, invoiceTotals, newInvoice, newInvoiceSchema, toInvoiceCreate, toInvoiceUpdate,
  toVisitInvoiceCreate, type InvoiceFormValues,
} from './invoice-schema';

const sectionSx = { border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px', overflow: 'hidden' };
/** One titled block of the invoice: header strip, then its content. */
const cardSx = { border: `1px solid ${palette.neutral['10']}`, borderRadius: '12px', backgroundColor: palette.solid.white, overflow: 'hidden' };
const cardHeadSx = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5,
  px: 2, py: 1.25, backgroundColor: palette.secondary['10'], borderBottom: `1px solid ${palette.neutral['10']}`,
} as const;
/*
 * Below md the heading row is hidden, so an item is a small labelled card: Item and Description full width,
 * Quantity beside Price, then the Total beside the delete button.
 */
const itemGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: '240px minmax(0, 1fr) 84px 112px 104px 32px' },
  gap: 1.25,
  alignItems: { xs: 'end', md: 'start' },
  px: 1.5,
};
const fullRowSx = { gridColumn: { xs: '1 / -1', md: 'auto' }, minWidth: 0 };
/** A field's name over it, on a phone only — the table's heading row names it on a wide screen. */
function PhoneLabel({ children }: { children: string }) {
  return <Typography sx={{ display: { xs: 'block', md: 'none' }, fontSize: 12.5, fontWeight: 500, color: palette.text.secondary, mb: 0.5 }}>{children}</Typography>;
}
const summaryLabelSx = { fontSize: 11.5, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: palette.text.secondary };
const mutedSx = { fontSize: 13, color: palette.text.secondary };

const TYPE_ITEMS = MANUAL_INVOICE_TYPES.map((value) => ({ value, label: INVOICE_TYPE_LABEL[value] }));
const ALL_TYPE_ITEMS = Object.entries(INVOICE_TYPE_LABEL).map(([value, label]) => ({ value, label }));

interface FormProps {
  onClose: () => void;
  /** Invoices were created (Add, or a visit's after review). */
  onCreated?: (invoices: string[]) => void;
  success: (message: string) => void;
}

/**
 * Add Invoice (`/billing/invoices/new`), Generate Invoice's review of a visit (`?appointment=`: the visit's
 * charges in the form, billed only on Create) and a cancelled visit's Cancellation Fee (`?cancelled=`).
 */
export function InvoicePage({ appointment, cancelled, ...rest }: FormProps & { appointment?: string | null; cancelled?: string | null }) {
  if (cancelled) return <CancelledFee key={cancelled} appointment={cancelled} {...rest} />;
  if (appointment) return <VisitDraft key={appointment} appointment={appointment} {...rest} />;
  return <InvoiceForm {...rest} />;
}

/** Edit Invoice (`/billing/invoices/:uuid/edit`). One that can no longer change says so and goes back. */
export function InvoiceEditPage({ uuid, ...rest }: FormProps & { uuid: string }) {
  const { invoice, isLoading, isError } = useInvoiceDetail(uuid);
  if (invoice?.editable) return <InvoiceForm key={uuid} invoice={invoice} {...rest} />;
  return (
    <>
      <PageHead title="Edit Invoice" onBack={rest.onClose} />
      {isLoading && <CardSkeleton fields={8} />}
      {(isError || invoice) && (
        <Typography sx={mutedSx}>{isError ? 'This invoice could not be loaded. Go back and try again.' : 'This invoice is closed or paid, so it can no longer be edited.'}</Typography>
      )}
    </>
  );
}

/** Generate Invoice: the visit's charges as a draft, then the form on them. */
function VisitDraft({ appointment, ...rest }: FormProps & { appointment: string }) {
  const { draft, isLoading, error } = useVisitInvoiceDraft(appointment);
  if (draft) return <InvoiceForm visit={draft} {...rest} />;
  return (
    <>
      <PageHead title="Review Invoice" onBack={rest.onClose} />
      {isLoading && <CardSkeleton fields={8} />}
      {error && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{apiMessage(error)}</Typography>}
    </>
  );
}

/** Cancelled Appointments → Generate Invoice: the missed visit's fee, priced from the cancellation policy. */
function CancelledFee({ appointment, ...rest }: FormProps & { appointment: string }) {
  const { row, isLoading, error } = useCancelledAppointment(appointment);
  if (row) return <InvoiceForm cancelled={row} {...rest} />;
  return (
    <>
      <PageHead title="Cancellation Fee Invoice" onBack={rest.onClose} />
      {isLoading && <CardSkeleton fields={8} />}
      {error ? <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{apiMessage(error)}</Typography>
        : !isLoading && <Typography sx={mutedSx}>This cancelled appointment could not be found. Go back and try again.</Typography>}
    </>
  );
}

/**
 * Add, Review and Edit are one form on one page: numbered steps left, a sticky
 * summary with the actions right. An invoice made from a claim follows it:
 * there only the due date, providers and note can be edited.
 */
function InvoiceForm({ invoice, visit, cancelled, onClose, onCreated, success }: FormProps & {
  invoice?: InvoiceDetail;
  /** A cancelled visit's Cancellation Fee: patient and type are fixed, the fee line comes from the policy. */
  cancelled?: CancelledAppointment;
  /** Generate Invoice's review: the visit's draft, billed on Create. */
  visit?: VisitInvoiceDrafts;
}) {
  const [failure, setFailure] = useState<string | null>(null);
  /** The picked patient as the search showed them ("Name — MRN 100150"), for the summary. */
  const [patientLabel, setPatientLabel] = useState(
    visit ? `${visit.patient_name} — MRN ${visit.patient_mrn}` : cancelled ? `${cancelled.patient.name} — MRN ${cancelled.patient.mrn}` : invoice ? `${invoice.patient.name} — MRN ${invoice.patient.mrn}` : '',
  );
  const actions = useInvoiceActions();
  const isNew = !invoice && !visit && !cancelled;
  // An invoice made from a claim follows its ERA / claim lines; a visit's own invoice is edited freely.
  const headerOnly = !!invoice && !!invoice.claim;
  // KAN-2606: money on it — its lines and insurance stand, new items may still be added.
  const paidFor = !!invoice && linesPaidFor(invoice);

  const { control, handleSubmit, setValue, formState: { isSubmitting, errors } } = useForm<InvoiceFormValues>({
    resolver: zodResolver(headerOnly ? invoiceHeadSchema : isNew ? newInvoiceSchema : invoiceSchema),
    defaultValues: invoice ? fromInvoice(invoice) : visit ? fromVisitDraft(visit) : cancelled ? fromCancelled(cancelled) : newInvoice(),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'lines' });
  const [lines, insurance, invoiceType, patient, appointment] = useWatch({ control, name: ['lines', 'insurance', 'invoiceType', 'patient', 'appointment'] });
  // Add Invoice → Encounter, on every type: the visit the invoice is for. Self Pay also loads that encounter's
  // codes (its claim's read only beside the patient's own); on the others the invoice is just linked to the visit.
  const picksEncounter = isNew && invoiceType !== '';
  const loadsCodes = isNew && invoiceType === 'self_pay';
  const { billing, isLoading: billingLoading, error: billingError } = useVisitBilling(loadsCodes ? appointment ?? '' : '');
  const encounterSettled = !!billing && !billing.editable;
  const linesLocked = headerOnly || encounterSettled;
  useEffect(() => {
    if (!billing) return;
    setValue('lines', fromVisitBilling(billing.self_pay_lines));
    if (billing.due_date) setValue('dueDate', billing.due_date);
    if (billing.note) setValue('note', billing.note);
  }, [billing, setValue]);
  const insuranceCodes = (billing?.insurance_lines ?? []).reduce((sum, line) => sum + Number(line.amount), 0);  // A locked invoice shows its stored figures: a patient-share invoice's lines are the shares, its subtotal the charge.
  const totals = linesLocked && invoice
    ? { subtotal: Number(invoice.subtotal), insurance: Number(invoice.insurance_amount), total: Number(invoice.total) }
    : billing
      ? (({ subtotal }) => ({ subtotal: subtotal + insuranceCodes, insurance: insuranceCodes, total: subtotal }))(invoiceTotals(lines ?? [], ''))
      : invoiceTotals(lines ?? [], insurance ?? '');
  const linesError = errors.lines?.message ?? errors.lines?.root?.message;
  const itemCount = (lines ?? []).filter((l) => l.procedure || l.isFee).length;

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    try {
      let created: string[] = [];
      if (invoice) {
        const { data } = await actions.update.mutateAsync({ uuid: invoice.uuid, data: toInvoiceUpdate(values, headerOnly) });
        success(`Invoice ${data.invoice_number ?? ''} updated — ${money(data.balance, { symbol: true })} due.`);
      } else if (billing && appointment) {
        const { data } = await actions.saveVisit.mutateAsync({
          data: { appointment, due_date: values.dueDate, service_date: values.serviceDate, note: values.note, lines: toInvoiceLines(values.lines) },
        });
        success(`Invoice ${data.invoice_number ?? ''} saved — ${money(data.balance, { symbol: true })} due.`);
        created = [data.uuid];
      } else {
        const { data } = await actions.create.mutateAsync({ data: visit ? toVisitInvoiceCreate(values, visit) : toInvoiceCreate(values) });
        success(data.map((row) => `Invoice ${row.invoice_number ?? ''} raised — ${money(row.total, { symbol: true })}.`).join(' '));
        created = data.map((row) => row.uuid);
      }
      // Close first: close goes back, and opening what was created must be the last navigation.
      onClose();
      if (created.length) onCreated?.(created);
    } catch (e) {
      setFailure(apiMessage(e));
    }
  });

  const title = invoice ? `Edit Invoice ${invoice.invoice_number ?? ''}` : visit ? 'Review Invoice' : cancelled ? 'Cancellation Fee Invoice' : 'Add Invoice';
  const subtitle = invoice
    ? (headerOnly ? 'Made from a claim: its items follow the claim, so only the due date, date of service, providers and note change here.'
      : paidFor ? 'Already partially paid: its items can\'t be changed or removed, but you can add new ones. Payments already taken stay on it.'
        : 'Change the items, due date or note. Payments already taken stay on it.')
    : visit
      ? `${visit.patient_name} · visit on ${formatDate(visit.service_date)}. Change anything below — nothing is billed until you create it.`
      : cancelled
        ? `${cancelled.patient.name} · ${cancelled.status_code === 'no_show' ? 'no-show' : 'cancelled visit'} on ${formatDate(cancelled.start_datetime)}. Cancellation policy fee: ${cancelled.fee_label}.${cancelled.fee_amount ? '' : ' Enter the amount below.'}`
        : 'Bill a patient for a visit, a fee or anything else they owe.';
  const saveLabel = invoice ? 'Save Changes' : visit || cancelled ? 'Create Invoice' : 'Save Invoice';

  return (
    <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <PageHead title={title} subtitle={subtitle} onBack={onClose} />
      <Box sx={pageGridSx}>
        <Box sx={stepsSx}>
          <Section title="Patient & Invoice Details" step={1}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <InvoiceHead
                control={control}
                setValue={setValue}
                invoice={invoice}
                isNew={isNew}
                onPatientLabel={setPatientLabel}
                patientOption={visit ? { key: visit.patient, value: `${visit.patient_name} — MRN ${visit.patient_mrn}` } : cancelled ? { key: cancelled.patient.uuid, value: `${cancelled.patient.name} — MRN ${cancelled.patient.mrn}` } : null}
                patientEmail={visit?.patient_email}
              />
              {picksEncounter && <EncounterPick control={control} setValue={setValue} patient={patient ?? ''} />}
            </Box>
          </Section>
          {billingLoading && <CardSkeleton fields={2} />}
          {billingError && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{apiMessage(billingError)}</Typography>}
          {billing && <EncounterInsurance billing={billing} />}

          <Box>
            <Box sx={cardSx}>
              <Box sx={cardHeadSx}>
                <Typography sx={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box component="span" sx={stepBadgeSx}>2</Box>
                  {billing ? 'Self-pay Codes' : 'Items'}
                  <Box component="span" sx={{ fontSize: 12, fontWeight: 600, px: 1, py: 0.25, borderRadius: '10px', backgroundColor: palette.primary['00'], color: palette.primary['80'] }}>
                    {itemCount}
                  </Box>
                </Typography>
                {!linesLocked && !cancelled && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', width: { xs: '100%', sm: 'auto' } }}>
                    <Box sx={{ width: { xs: '100%', sm: 300 } }}>
                      <AddCodes control={control} append={append} remove={remove} />
                    </Box>
                  </Box>
                )}
              </Box>
              <Box sx={{ overflowX: 'auto' }}>
                <Box sx={{ ...itemGridSx, py: 1.25, display: { xs: 'none', md: 'grid' }, backgroundColor: palette.stroke['02'], borderBottom: `1px solid ${palette.neutral['10']}` }}>
                  {['Item', 'Description', 'Quantity', 'Price', 'Total', ''].map((heading, i) => (
                    <Typography key={heading || 'remove'} sx={{ fontSize: 13, fontWeight: 600, color: palette.neutral['70'], textAlign: i < 2 ? 'left' : 'right' }}>{heading}</Typography>
                  ))}
                </Box>
                {fields.map((field, index) => (
                  <LineRow
                    key={field.id}
                    index={index}
                    control={control}
                    setValue={setValue}
                    readOnly={linesLocked || !!field.locked}
                    initialLabel={field.procedureLabel}
                    storedAmount={linesLocked ? invoice?.lines[index]?.amount : undefined}
                    billTo={invoice?.lines[index]?.bill_to || undefined}
                    onRemove={!field.locked && (fields.length > 1 || invoiceType === 'cancellation_fee') ? () => remove(index) : undefined}
                  />
                ))}
                {!fields.length && (
                  <Box sx={{ p: 3, textAlign: 'center' }}>
                    <MaterialSymbol name="assignment" size={28} color={palette.neutral['40']} />
                    <Typography sx={{ ...mutedSx, mt: 0.5 }}>
                      {invoiceType === 'cancellation_fee' ? "No items — the missed visit's cancellation fee is billed." : 'No items yet — search and tick CPT codes above; each comes priced from the fee schedule, and its price can be changed.'}
                    </Typography>
                  </Box>
                )}
              </Box>
              {!linesLocked && (
                <Box sx={{ display: 'flex', gap: 1, px: 2, py: 1.25, borderTop: `1px solid ${palette.neutral['10']}` }}>
                  <CustomButton variant="text" size="sm" icon={<MaterialSymbol name="add" size={16} />} onClick={() => append(emptyLine())}>Add a blank item</CustomButton>
                </Box>
              )}
            </Box>
            {linesError && <Typography role="alert" sx={{ fontSize: 12, color: palette.negative.main, mt: 1 }}>{linesError}</Typography>}
          </Box>

          <Box sx={cardSx}>
            <Box sx={cardHeadSx}>
              <Typography sx={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box component="span" sx={stepBadgeSx}>3</Box>Invoice Note
                <Typography component="span" sx={{ ...mutedSx, fontWeight: 400 }}>Optional</Typography>
              </Typography>
            </Box>
            <Box sx={{ p: 2 }}>
              <RHFTextArea<InvoiceFormValues> name="note" control={control} placeholder="Shown to the patient on the invoice" minRow={4} maxLength={2000} ariaLabel="Invoice Note" />
            </Box>
          </Box>
        </Box>

        <Box sx={asideSx}>
          <PatientStrip control={control} label={patientLabel} />
          <Box sx={dueHeroSx}>
            <Typography sx={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.85 }}>Patient Owes</Typography>
            <Typography sx={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>{formatMoney(totals.total, { symbol: true })}</Typography>
            <Typography sx={{ fontSize: 12.5, opacity: 0.85 }}>
              {itemCount} item{itemCount === 1 ? '' : 's'}{totals.insurance > 0 ? ` · ${formatMoney(totals.insurance, { symbol: true })} billed to insurance` : ''}
            </Typography>
          </Box>
          <Box sx={{ ...cardSx, p: 2, display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', rowGap: 1.5 }}>
            <Typography sx={summaryLabelSx}>Subtotal</Typography>
            <Typography sx={{ fontSize: 14, textAlign: 'right' }}>{formatMoney(totals.subtotal)}</Typography>
            <Typography sx={summaryLabelSx}>Insurance</Typography>
            {billing ? (
              <Typography sx={{ fontSize: 14, textAlign: 'right' }}>{formatMoney(totals.insurance)}</Typography>
            ) : (
              <Box sx={{ width: 128 }}>
                <RHFInput<InvoiceFormValues> name="insurance" control={control} placeholder="0.00" isDecimal disableField={linesLocked || !!visit || paidFor} ariaLabel="Insurance" bgWhite />
              </Box>
            )}
            <Typography sx={summaryLabelSx}>Balance Due</Typography>
            <Typography sx={{ fontSize: 14, textAlign: 'right' }}>{formatMoney(totals.total)}</Typography>
            {invoice && (
              <>
                <Typography sx={summaryLabelSx}>Paid</Typography>
                <Typography sx={{ fontSize: 14, textAlign: 'right' }}>{money(invoice.paid_amount)}</Typography>
              </>
            )}
          </Box>
          {failure && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{failure}</Typography>}
          <CustomButton type="submit" fullWidth loading={isSubmitting} disabled={encounterSettled}>{saveLabel}</CustomButton>
          <CustomButton variant="outline" fullWidth disabled={isSubmitting} onClick={onClose}>Cancel</CustomButton>
        </Box>
      </Box>
    </Box>
  );
}

/** The page's title row: back, title, and one line on what this page does. */
export function PageHead({ title, subtitle, onBack, children }: { title: ReactNode; subtitle?: ReactNode; onBack: () => void; children?: ReactNode }) {
  return (
    <Box sx={pageHeadSx}>
      <CustomButton variant="text" size="sm" aria-label="Back" icon={<MaterialSymbol name="chevron_left" size={22} />} onClick={onBack} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography component="h1" sx={pageTitleSx}>{title}</Typography>
        {subtitle && <Typography component="div" sx={mutedSx}>{subtitle}</Typography>}
      </Box>
      {children && (
        <Box
          sx={{
            // Phones: two even columns under the title (an odd last button takes the whole row); wider: one wrapping row.
            display: { xs: 'grid', sm: 'flex' },
            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))' },
            flexWrap: 'wrap',
            gap: 1,
            width: { xs: '100%', sm: 'auto' },
            '& button': { width: { xs: '100%', sm: 'auto' } },
            '& > :last-child:nth-child(odd)': { gridColumn: { xs: '1 / -1' } },
          }}
        >
          {children}
        </Box>
      )}
    </Box>
  );
}

/** Who the invoice is for, at the top of the summary — the patient picked in step 1. */
function PatientStrip({ control, label }: { control: Control<InvoiceFormValues>; label: string }) {
  const [patient, dueDate] = useWatch({ control, name: ['patient', 'dueDate'] });
  const [name, mrn] = patient && label ? label.split(' — ') : [null, null];
  return (
    <Box sx={patientStripSx}>
      <Box component="span" sx={avatarDotSx}><MaterialSymbol name="person" size={20} /></Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {name ?? 'No patient yet'}
        </Typography>
        <Typography sx={{ ...mutedSx, fontSize: 12.5 }}>
          {name ? [mrn, dueDate ? `Due ${formatDate(dueDate)}` : null].filter(Boolean).join(' · ') : 'Pick the patient in step 1'}
        </Typography>
      </Box>
    </Box>
  );
}

/** Patient, email, due date, type and the four providers — the document's head. */
function InvoiceHead({ control, setValue, invoice, isNew, onPatientLabel, patientOption = null, patientEmail }: {
  control: Control<InvoiceFormValues>;
  onPatientLabel?: (label: string) => void;
  setValue: UseFormSetValue<InvoiceFormValues>;
  invoice?: InvoiceDetail;
  isNew: boolean;
  /** The patient's label when the form opens on a known patient without a saved invoice (a visit's review). */
  patientOption?: { key: string; value: string } | null;
  /** That patient's email — the picker never fires for a patient the form opens on (KAN-2465). */
  patientEmail?: string;
}) {
  const [search, setSearch] = useState('');
  const patients = usePatientPick(search);
  const providers = useProviderOptions();
  const selfPay = hasProviderRoles(useWatch({ control, name: 'invoiceType' }));
  const [email, setEmail] = useState(invoice?.patient_email ?? patientEmail ?? '');
  const baseItems = providers.options.map((o) => ({ value: o.key, label: o.value }));
  // The saved provider stays selectable even when it has left the list (inactive).
  const itemsWith = (saved?: { uuid: string; name: string } | null) =>
    saved && !baseItems.some((item) => item.value === saved.uuid) ? [{ value: saved.uuid, label: saved.name }, ...baseItems] : baseItems;
  const providerSelect = (name: 'billingProvider' | 'provider' | 'orderingProvider', label: string, saved?: { uuid: string; name: string } | null) => (
    <Box sx={{ minWidth: 0 }}>
      {/* Add Invoice: the provider picks which encounters list, so it is required there (KAN-2513). */}
      <CustomLabel label={label} isRequired={isNew && name === 'provider'} />
      <RHFSelect<InvoiceFormValues> name={name} control={control} placeholder="Select" items={itemsWith(saved)} enableDeselect bgWhite />
      {providers.denied && <LookupDeniedHint thing="the provider list" />}
    </Box>
  );

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>
      <Box sx={{ minWidth: 0 }}>
        <CustomLabel label="Patient Name" isRequired />
        <Controller
          name="patient"
          control={control}
          render={({ field, fieldState }) => (
            <CustomAutoComplete
              options={patients.options}
              value={field.value}
              initialOption={invoice ? { key: invoice.patient.uuid, value: `${invoice.patient.name} — MRN ${invoice.patient.mrn}` } : patientOption}
              onChange={(uuid) => {
                field.onChange(uuid);
                setEmail(patients.emailOf(uuid) ?? '');
                onPatientLabel?.(patients.options.find((option) => option.key === uuid)?.value ?? '');
                setValue('appointment', '');
                setValue('serviceDate', '');
              }}
              onInputChange={setSearch}
              loading={patients.loading}
              placeholder="Select"
              disabled={!isNew}
              hasError={!!fieldState.error}
              errorMessage={fieldState.error?.message}
              ariaLabel="Patient Name"
            />
          )}
        />
        {patients.denied && <LookupDeniedHint thing="patient search" />}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <CustomLabel label="Patient Email" />
        <CustomInput name="email" placeholder="From the patient's chart" value={email || DASH} onChange={() => {}} disableField />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <CustomLabel label="Due Date" isRequired />
        <RHFDatePicker<InvoiceFormValues> name="dueDate" control={control} bgWhite />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <CustomLabel label="Date of Service" isRequired />
        {/* Picking an encounter fills its date; it can be changed here and on any edit after (the visit keeps its own date). */}
        <RHFDatePicker<InvoiceFormValues> name="serviceDate" control={control} bgWhite />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <CustomLabel label="Invoice Type" isRequired />
        <RHFSelect<InvoiceFormValues> name="invoiceType" control={control} placeholder="Select" items={isNew ? TYPE_ITEMS : ALL_TYPE_ITEMS} isDisabled={!isNew} enableDeselect={false} bgWhite />
      </Box>
      {!selfPay && providerSelect('provider', 'Provider Name', invoice?.provider)}
      {selfPay && providerSelect('billingProvider', 'Billing Provider', invoice?.billing_provider)}
      {selfPay && providerSelect('provider', 'Rendering Provider', invoice?.provider)}
      {selfPay && providerSelect('orderingProvider', 'Ordering Provider', invoice?.ordering_provider)}
      {selfPay && <Box sx={{ minWidth: 0 }}>
        <CustomLabel label="Referring Provider Name" />
        <RHFInput<InvoiceFormValues> name="referringName" control={control} placeholder="Enter Referring Provider Name" maxLength={120} ariaLabel="Referring Provider Name" bgWhite />
      </Box>}
      {selfPay && <Box sx={{ minWidth: 0 }}>
        <CustomLabel label="Referring Provider NPI" />
        <RHFInput<InvoiceFormValues> name="referringNpi" control={control} placeholder="10-digit NPI" maxLength={10} ariaLabel="Referring Provider NPI" bgWhite />
      </Box>}
    </Box>
  );
}

/** A titled, numbered step of the page. */
function Section({ title, step, children }: { title: string; step: number; children: ReactNode }) {
  return (
    <Box sx={cardSx}>
      <Box sx={cardHeadSx}>
        <Typography sx={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box component="span" sx={stepBadgeSx}>{step}</Box>{title}
        </Typography>
      </Box>
      <Box sx={{ p: 2 }}>{children}</Box>
    </Box>
  );
}

/**
 * Add Codes: tick CPT codes in one search and each becomes an item at its fee from the code master; untick
 * removes it. Empty items still waiting for a code give way to the ticked ones.
 */
function AddCodes({ control, append, remove }: {
  control: Control<InvoiceFormValues>;
  append: UseFieldArrayAppend<InvoiceFormValues, 'lines'>;
  remove: UseFieldArrayRemove;
}) {
  const [search, setSearch] = useState('');
  const { codes, loading, loadMore } = useCodeSearch('CPT', search);
  const lines = useWatch({ control, name: 'lines' }) ?? [];
  const ticked = [...new Map(lines.filter((l) => l.procedure).map((l) => [l.procedure, {
    key: l.procedure, value: l.procedureLabel || l.description, chip: (l.procedureLabel || l.description).split(' - ')[0],
  }])).values()];

  const onTick = (next: { key: string }[]) => {
    const keep = new Set(next.map((o) => o.key));
    // A paid-for code (KAN-2606) stays however it is unticked.
    const drop = lines.flatMap((l, i) => (!l.locked && ((l.procedure && !keep.has(l.procedure)) || (!l.procedure && !l.isFee && !l.description)) ? [i] : []));
    remove(drop);
    const added = next.filter((o) => !lines.some((l) => l.procedure === o.key)).flatMap((o) => {
      const code = codes.find((c) => c.uuid === o.key);
      return code ? [{
        ...emptyLine(), procedure: code.uuid, procedureLabel: `${code.code} - ${code.description}`, description: code.description,
        unitPrice: code.professional_fee ? Number(code.professional_fee).toFixed(2) : '',
      }] : [];
    });
    if (added.length) append(added);
  };

  return (
    <CustomMultiAutoComplete
      options={codes.map((c) => ({ key: c.uuid, value: `${c.code} - ${c.description}`, chip: c.code, favorite: c.is_favorite }))}
      value={ticked}
      onChange={onTick}
      onLoadMore={loadMore}
      onInputChange={setSearch}
      loading={loading}
      placeholder="Select"
      ariaLabel="Search CPT codes and tick to add items"
      compact
    />
  );
}

/** Add Invoice → Encounter: the patient's claimed or finished visits with the picked provider. On Self Pay picking one loads its codes; on the other types it links the invoice to the visit. */
function EncounterPick({ control, setValue, patient }: {
  control: Control<InvoiceFormValues>; setValue: UseFormSetValue<InvoiceFormValues>; patient: string;
}) {
  const [appointment, provider] = useWatch({ control, name: ['appointment', 'provider'] });
  const visits = useBillableVisits(patient, provider ?? '');
  const serviceDate = appointment ? visits.serviceDateOf(appointment) : undefined;
  // Picking an encounter fills its date; clearing it leaves the date to edit.
  useEffect(() => { if (serviceDate) setValue('serviceDate', serviceDate, { shouldValidate: true }); }, [serviceDate, setValue]);
  // Another provider picked: an encounter of the last one no longer applies.
  const stale = !!appointment && !visits.loading && !visits.options.some((o) => o.value === appointment);
  useEffect(() => { if (stale) setValue('appointment', ''); }, [stale, setValue]);
  const placeholder = !patient ? 'Select a patient first'
    : !provider ? 'Select a provider first'
      : visits.options.length || visits.loading ? 'Select' : 'No encounter to bill';
  return (
    <Box sx={{ maxWidth: 560 }}>
      <CustomLabel label="Encounter" isRequired />
      <RHFSelect<InvoiceFormValues>
        name="appointment"
        control={control}
        placeholder={placeholder}
        items={visits.options}
        isDisabled={!patient || !provider}
        enableDeselect
        bgWhite
      />
      {visits.denied && <LookupDeniedHint thing="the patient's encounters" />}
    </Box>
  );
}

/** The encounter's codes on its claim: billed to insurance, never edited here. */
function EncounterInsurance({ billing }: { billing: VisitBilling }) {
  return (
    <Box>
      {!billing.editable ? (
        <Typography role="note" sx={{ ...mutedSx, mb: 1 }}>
          Invoice {billing.invoice_number} is written off, so its codes can no longer change.
        </Typography>
      ) : billing.self_pay_lines.some((line) => 'locked' in line && line.locked) && (
        <Typography role="note" sx={{ ...mutedSx, mb: 1 }}>
          Invoice {billing.invoice_number} is already paid or partially paid, so its codes can&apos;t be changed or removed. You can still add new codes.
        </Typography>
      )}
      {billing.insurance_lines.length > 0 && (
        <Box sx={sectionSx}>
          <Box sx={{ px: 1.5, py: 1, backgroundColor: palette.stroke['02'], borderBottom: `1px solid ${palette.neutral['10']}` }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
              Billed to insurance{billing.claim_number ? ` — claim ${billing.claim_number}` : ''} · read only
            </Typography>
          </Box>
          {billing.insurance_lines.map((line, index) => (
            <Box key={`${line.code}-${index}`} sx={{ display: 'flex', gap: 2, px: 1.5, py: 1, '&:not(:last-of-type)': { borderBottom: `1px solid ${palette.neutral['10']}` } }}>
              <Typography sx={{ fontSize: 14, fontWeight: 600, width: 80, flexShrink: 0 }}>{line.code}</Typography>
              <Typography sx={{ fontSize: 14, flex: 1, minWidth: 0 }}>{line.description}</Typography>
              <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>× {Number(line.quantity)}</Typography>
              <Typography sx={{ fontSize: 14, width: 104, textAlign: 'right' }}>{formatMoney(Number(line.amount))}</Typography>
            </Box>
          ))}
        </Box>
      )}
      <Typography sx={{ ...mutedSx, mt: 1 }}>The patient&apos;s self-pay codes are the items below.</Typography>
    </Box>
  );
}

/** One item: a CPT from the code master (priced at its current fee) or a free fee line. */
function LineRow({ index, control, setValue, readOnly, initialLabel, storedAmount, billTo, onRemove }: {
  index: number;
  control: Control<InvoiceFormValues>;
  setValue: UseFormSetValue<InvoiceFormValues>;
  readOnly: boolean;
  initialLabel: string;
  /** A saved line's own amount, shown as it stands rather than recomputed. */
  storedAmount?: string;
  /** A split visit's line: on the claim (insurance) or the patient's own. */
  billTo?: string;
  onRemove?: () => void;
}) {
  const [search, setSearch] = useState('');
  const { codes, loading, denied, loadMore } = useCodeSearch('CPT', search);
  const line = useWatch({ control, name: `lines.${index}` });
  // A code on another item is shown but cannot be picked again: more of it is that item's quantity (KAN-2505).
  const allLines = useWatch({ control, name: 'lines' }) ?? [];
  const taken = new Set(allLines.flatMap((l, i) => (i !== index && l.procedure ? [l.procedure] : [])));
  const amount = storedAmount !== undefined ? Number(storedAmount) : (Number(line?.quantity) || 0) * (Number(line?.unitPrice) || 0);

  const pick = (uuid: string) => {
    setValue(`lines.${index}.procedure`, uuid, { shouldValidate: true });
    const code = codes.find((row) => row.uuid === uuid);
    if (!code) return;
    setValue(`lines.${index}.procedureLabel`, `${code.code} - ${code.description}`);
    setValue(`lines.${index}.description`, code.description, { shouldValidate: true });
    if (code.professional_fee) setValue(`lines.${index}.unitPrice`, Number(code.professional_fee).toFixed(2), { shouldValidate: true });
  };

  return (
    <Box sx={{ ...itemGridSx, py: 1.25, '&:not(:last-of-type)': { borderBottom: `1px solid ${palette.neutral['10']}` } }}>
      <Box sx={fullRowSx}>
        <PhoneLabel>Item</PhoneLabel>
        {line?.isFee ? (
          <Typography sx={{ fontSize: 14, fontWeight: 500, py: { xs: 0, md: 1 } }}>Fee</Typography>
        ) : (
          <Controller
            name={`lines.${index}.procedure`}
            control={control}
            render={({ field, fieldState }) => (
              <CustomAutoComplete
                options={codes.map((code) => ({ key: code.uuid, value: `${code.code} - ${code.description}`, favorite: code.is_favorite, disabled: taken.has(code.uuid) }))}
              onLoadMore={loadMore}
                value={field.value}
                initialOption={field.value ? { key: field.value, value: initialLabel } : null}
                onChange={pick}
                onInputChange={setSearch}
                loading={loading}
                placeholder="Select"
                disabled={readOnly}
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
                ariaLabel={`Item ${index + 1}`}
              />
            )}
          />
        )}
        {denied && <LookupDeniedHint thing="the code master" />}
      </Box>
      <Box sx={fullRowSx}>
        <PhoneLabel>Description</PhoneLabel>
        <RHFInput<InvoiceFormValues> name={`lines.${index}.description`} control={control} placeholder="Description" maxLength={255} disableField={readOnly} ariaLabel={`Description ${index + 1}`} bgWhite />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <PhoneLabel>Quantity</PhoneLabel>
        <RHFInput<InvoiceFormValues> name={`lines.${index}.quantity`} control={control} placeholder="Qty" isNumeric disableField={readOnly} ariaLabel={`Quantity ${index + 1}`} bgWhite />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <PhoneLabel>Price</PhoneLabel>
        <RHFInput<InvoiceFormValues> name={`lines.${index}.unitPrice`} control={control} placeholder="0.00" isDecimal disableField={readOnly} ariaLabel={`Price ${index + 1}`} bgWhite />
      </Box>
      <Box sx={{ textAlign: { xs: 'left', md: 'right' }, py: 1, display: { xs: 'flex', md: 'block' }, alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
        <Typography component="span" sx={{ display: { xs: 'inline', md: 'none' }, fontSize: 12.5, fontWeight: 500, color: palette.text.secondary }}>Total</Typography>
        <Typography sx={{ fontSize: 14, fontWeight: { xs: 600, md: 400 } }}>{formatMoney(amount)}</Typography>
        {billTo && (
          <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: billTo === 'insurance' ? palette.informative['70'] : palette.text.secondary }}>
            {billTo === 'insurance' ? 'Billed to insurance' : 'Patient self pay'}
          </Typography>
        )}
      </Box>
      <Box sx={{ py: 0.5, display: 'flex', justifyContent: 'flex-end' }}>
        {!readOnly && onRemove && (
          <CustomButton variant="text" size="sm" icon={<MaterialSymbol name="delete" size={18} color={palette.negative.main} />} onClick={onRemove} aria-label={`Remove item ${index + 1}`} />
        )}
      </Box>
    </Box>
  );
}
