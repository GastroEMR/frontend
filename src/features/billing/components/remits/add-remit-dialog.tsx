import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm, useFormState, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, LinearProgress, Typography } from '@mui/material';
import {
  CardSkeleton, CustomAutoComplete, CustomButton, CustomDialog, CustomFileUpload, CustomLabel, LookupDeniedHint, MaterialSymbol,
} from '../../../../components/common';
import type { FileItem } from '../../../../components/common/custom-fileupload/custom-fileupload';
import { RHFDatePicker, RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { usePayerSearch } from '../../../../hooks/use-payer-search';
import { formatMoney } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useBillingPracticeOptions, useClaimLines, useClaimSearch, useRemitActions } from '../../hooks/use-remits';
import { apiMessage } from '../billing-format';
import {
  badgeSx, errorTextSx, fieldGridSx, itemCardSx, mutedTextSx, sectionSx, sectionTitleSx,
} from '../claims/claim-editor-styles';
import { NOTICE_TONES, noticeSx, previewPaneSx, splitSx, type NoticeTone } from './add-remit-styles';
import {
  ACCOUNT_MAX_DIGITS, ADJUSTMENT_GROUPS, CHECK_LABEL, CLAIM_STATUS_CODES, REMIT_STATUS_OPTIONS, emptyRemitClaim, emptyRemitEntry, emptyUnmatchedLine, fromEraDraft, isScannedEob,
  linesFrom, PAYMENT_METHODS, ROUTING_DIGITS, type EraPrefill,
  remitEntrySchema, toManualRemit, type RemitEntryValues,
} from './remit-entry-schema';

/** An X12 835 (`POST remits/read/`), or a scanned EOB (PDF / image, `PUT remits/<uuid>/pdf/`): at most 5 MB. */
const UPLOAD_ACCEPT = '.835,.txt,.edi,.pdf,.png,.jpg,.jpeg';
const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Add Remit (W7): one upload at the top — an 835 is read and fills the form (our claims matched), a scanned
 * EOB is shown beside the form to key in from and kept with the remit — then a paper EOB keyed in by hand — the payment, who paid and
 * into which account, then each claim it pays with what it allowed, paid and
 * adjusted per line. Saved as a Manual Entry remit, Not Posted; its scanned
 * EOB, when picked, is kept with it. Posting is the same Post as any remit.
 */
export default function AddRemitDialog({ onClose, success, error }: {
  onClose: () => void;
  success: (message: string) => void;
  error: (message: string) => void;
}) {
  const actions = useRemitActions();
  const practices = useBillingPracticeOptions();
  const [payerSearch, setPayerSearch] = useState('');
  const payers = usePayerSearch(payerSearch);
  // The scanned EOB (kept with the remit) and the 835 read into the form, with the file being read meanwhile.
  const [files, setFiles] = useState<FileItem[]>([]);
  // `file`: the 835 itself, kept with the remit once it is saved.
  const [read, setRead] = useState<{ prefill: EraPrefill; source: string; file: File } | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const prefill = read?.prefill;
  const [failure, setFailure] = useState<string | null>(null);
  const file = files[0] && !files[0].error ? files[0].file : null;
  // The attached EOB as a page the biller reads from while typing (revoked when the file goes or the dialog closes).
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const { control, handleSubmit, reset, formState: { isSubmitting, errors } } = useForm<RemitEntryValues>({
    resolver: zodResolver(remitEntrySchema),
    defaultValues: emptyRemitEntry(),
  });

  /** A scanned EOB is attached and previewed; an 835 is read and replaces the form with what it pays. */
  const pick = async (items: FileItem[]) => {
    const [item] = items;
    if (!item) return setFiles([]);
    if (item.error) return error(item.error);
    // Named here, before anything is sent: an empty 835 or scan has nothing to read or keep.
    if (item.file.size === 0) return error('The file is empty.');
    if (isScannedEob(item.file)) return setFiles([item]);
    setReading(item.name);
    try {
      // The SDK types a multipart file as a string; the mutator sends the File as is.
      const { data } = await actions.read.mutateAsync({ data: { file: item.file as unknown as string } });
      const next = fromEraDraft(data);
      reset(next.values);
      setRead({ prefill: next, source: item.name, file: item.file });
    } catch (e) {
      error(apiMessage(e));
    } finally {
      setReading(null);
    }
  };
  // The payer picker shows a pre-filled payer only when it is among its options.
  const payerOptions = prefill?.payerOption && !payers.options.some((o) => o.key === prefill.payerOption?.key)
    ? [prefill.payerOption, ...payers.options] : payers.options;
  const scannedPreview = preview;
  const claims = useFieldArray({ control, name: 'claims' });
  const [amount, entered] = useWatch({ control, name: ['amount', 'claims'] });
  const linesPaid = (entered ?? []).flatMap((claim) => claim.lines).reduce((sum, line) => sum + (Number(line.paid) || 0), 0);

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    let remit;
    try {
      // Filled by reading an 835: saved as EDI Upload (a paper EOB keyed in stays Manual Entry).
      remit = (await actions.create.mutateAsync({ data: { ...toManualRemit(values), read_from_835: !!read } })).data;
    } catch (e) {
      setFailure(apiMessage(e));
      return;
    }
    if (read) {
      try {
        // The 835 itself, so the remit's page can hand it back (the SDK types a multipart file as a string).
        await actions.uploadEra.mutateAsync({ uuid: remit.uuid, data: { file: read.file as unknown as string } });
      } catch (e) {
        error(`Remit ${remit.check_number} saved, but the 835 file was not kept: ${apiMessage(e)}`);
        onClose();
        return;
      }
    }
    if (file) {
      try {
        // The SDK types a multipart file as a string; the mutator sends the File as is.
        await actions.uploadPdf.mutateAsync({ uuid: remit.uuid, data: { file: file as unknown as string } });
      } catch (e) {
        error(`Remit ${remit.check_number} saved, but the EOB file did not upload: ${apiMessage(e)}`);
        onClose();
        return;
      }
    }
    success(`Remit ${remit.check_number} added for ${formatMoney(Number(remit.paid_amount), { symbol: true })}. Post it to apply the payments.`);
    onClose();
  });

  const upload = (
    <Box sx={sectionSx}>
      <Typography sx={sectionTitleSx}>Upload ERA or EOB</Typography>
      <CustomFileUpload
        type="drag-drop"
        accept={UPLOAD_ACCEPT}
        multiple={false}
        maxFiles={1}
        maxFileSize={UPLOAD_MAX_BYTES}
        files={files}
        onFilesChange={(items) => void pick(items)}
        placeholder="Drop the 835 file or the scanned EOB here, or click to browse"
        helperText="Optional. An 835 (.835, .txt, .edi) fills in the form below; a PDF, PNG or JPEG EOB is shown beside it and kept with the remit. Up to 5 MB."
        disabled={isSubmitting || !!reading}
      />
      {reading && (
        <Box sx={{ mt: 1 }}>
          <Typography sx={{ ...mutedTextSx, mb: 0.5 }}>Reading {reading}…</Typography>
          <LinearProgress
            aria-label={`Reading ${reading}`}
            sx={{
              height: 6, borderRadius: '999px', backgroundColor: palette.neutral['10'],
              '& .MuiLinearProgress-bar': { borderRadius: '999px', backgroundColor: palette.primary.main },
            }}
          />
        </Box>
      )}
    </Box>
  );

  const claimsError = errors.claims?.root?.message ?? errors.claims?.message;

  return (
    <CustomDialog
      title={prefill ? 'Add Remit — from uploaded ERA' : 'Add Remit'}
      open
      onClose={() => !isSubmitting && onClose()}
      width={{ xs: '100%', lg: scannedPreview ? 1280 : 1040 }}
    >
      <Box component="form" onSubmit={submit} noValidate>
        {prefill && (
          <Notice tone={prefill.notMatched || prefill.needsReview ? 'warning' : 'success'}>
            <strong>Read from {read?.source}:</strong> {prefill.values.claims.length} claim(s) —{' '}
            {prefill.matched} matched to our claims{prefill.needsReview ? `, ${prefill.needsReview} matched but need review (billed to another payer or never submitted — not posted until checked)` : ''}{prefill.notMatched ? `, ${prefill.notMatched} not in the system (kept as Not matched, to match later from the remit's page)` : ''}.
            {' '}Check the values below, then Save Remit.
          </Notice>
        )}
        {prefill?.unknownPayer && (
          <Notice tone="warning">
            The payer <strong>{prefill.unknownPayer}</strong> on the ERA is not in the payer master. Select the payer below.
          </Notice>
        )}
        {prefill?.unknownPractice && (
          <Notice tone="warning">
            No billing provider matches the payee <strong>{prefill.unknownPractice}</strong> on the ERA. Select the billing provider below.
          </Notice>
        )}
        {scannedPreview && (
          <Notice tone="info">
            A PDF or image EOB cannot be read automatically. It is shown on the left: key in the payment and each claim from it,
            then Save Remit. The EOB is kept with the remit.
          </Notice>
        )}
        <Box sx={scannedPreview ? splitSx : undefined}>
        {scannedPreview && (
          <Box sx={previewPaneSx}>
            {file?.type.startsWith('image/')
              ? <Box component="img" src={preview} alt="Uploaded EOB" sx={{ width: '100%', display: 'block' }} />
              : <Box component="iframe" src={preview} title="Uploaded EOB" sx={{ width: '100%', height: '68vh', border: 0, display: 'block' }} />}
          </Box>
        )}
        <Box sx={{ maxHeight: '68vh', overflowY: 'auto', pr: 1 }}>
          {upload}

          <Box sx={sectionSx}>
            <Typography sx={sectionTitleSx}>Payment Details</Typography>
            <Box sx={fieldGridSx(3)}>
              <Box>
                <CustomLabel label={CHECK_LABEL} isRequired />
                <RHFInput<RemitEntryValues> name="checkNumber" control={control} placeholder="Check / EFT trace number" maxLength={64} bgWhite />
              </Box>
              <Box>
                <CustomLabel label="Payment Method" isRequired />
                <RHFSelect<RemitEntryValues> enableDeselect={false} name="paymentMethod" control={control} placeholder="Select" items={PAYMENT_METHODS} bgWhite />
              </Box>
              <Box>
                <CustomLabel label="Amount ($)" isRequired />
                <RHFInput<RemitEntryValues> name="amount" control={control} placeholder="0.00" isDecimal bgWhite />
              </Box>
              <Box>
                <CustomLabel label="Paid Date" isRequired />
                <RHFDatePicker<RemitEntryValues> name="paidDate" control={control} disableFuture />
              </Box>
              <Box>
                <CustomLabel label="Received Date" />
                <RHFDatePicker<RemitEntryValues> name="receivedDate" control={control} disableFuture />
              </Box>
            </Box>
          </Box>

          <Box sx={sectionSx}>
            <Typography sx={sectionTitleSx}>Payer &amp; Billing Provider</Typography>
            <Box sx={fieldGridSx(2)}>
              <Box>
                <CustomLabel label="Payer" isRequired />
                <Controller
                  name="payer"
                  control={control}
                  render={({ field, fieldState }) => (
                    <CustomAutoComplete
                      options={payerOptions}
                      value={field.value}
                      onChange={field.onChange}
                      onInputChange={setPayerSearch}
                      loading={payers.loading}
                      placeholder="Select"
                      ariaLabel="Payer"
                      noOptionsText="No payers match"
                      hasError={!!fieldState.error}
                      errorMessage={fieldState.error?.message}
                    />
                  )}
                />
              </Box>
              <Box>
                <CustomLabel label="Billing Provider" />
                <RHFSelect<RemitEntryValues> name="billingPractice" control={control} placeholder="Select" items={practices.options} enableDeselect bgWhite />
                {practices.denied && <LookupDeniedHint thing="the billing providers" />}
              </Box>
            </Box>
          </Box>

          <Box sx={sectionSx}>
            <Typography sx={sectionTitleSx}>Bank Details</Typography>
            <Box sx={fieldGridSx(4)}>
              {([
                ['payerRouting', 'Payer Routing Number', ROUTING_DIGITS],
                ['payerAccount', 'Payer Account Number', ACCOUNT_MAX_DIGITS],
                ['provRouting', 'Receiver Routing Number', ROUTING_DIGITS],
                ['provAccount', 'Receiver Account Number', ACCOUNT_MAX_DIGITS],
              ] as const).map(([name, label, digits]) => (
                <Box key={name}>
                  <CustomLabel label={label} />
                  <RHFInput<RemitEntryValues> name={name} control={control} placeholder={label} maxLength={digits} isNumeric bgWhite />
                </Box>
              ))}
            </Box>
          </Box>

          <Box sx={sectionSx}>
            <Typography sx={sectionTitleSx}>Claims on this Remit</Typography>
            {claims.fields.map((field, index) => (
              <RemitClaimCard
                key={field.id}
                index={index}
                control={control}
                canRemove={claims.fields.length > 1}
                onRemove={() => claims.remove(index)}
              />
            ))}
            {claimsError && <Typography sx={errorTextSx}>{claimsError}</Typography>}
            <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="add" size={16} />} onClick={() => claims.append(emptyRemitClaim())}>
              Add Claim
            </CustomButton>
          </Box>

        </Box>
        </Box>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 1, pt: 2, borderTop: `1px solid ${palette.neutral['10']}` }}>
          <Typography sx={{ ...mutedTextSx, mr: 'auto' }}>
            Lines paid {formatMoney(linesPaid, { symbol: true })} of {formatMoney(Number(amount) || 0, { symbol: true })}
          </Typography>
          {failure && <Typography role="alert" sx={{ ...errorTextSx, mt: 0, width: '100%', textAlign: 'right' }}>{failure}</Typography>}
          <CustomButton variant="outline" disabled={isSubmitting} onClick={onClose}>Cancel</CustomButton>
          <CustomButton type="submit" loading={isSubmitting} disabled={!!reading}>Save Remit</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}

/** A one-line notice above a form section: what the upload found, or what the biller should check. */
function Notice({ tone, children }: { tone: NoticeTone; children: ReactNode }) {
  return (
    <Box role="status" sx={noticeSx(tone)}>
      <MaterialSymbol name={NOTICE_TONES[tone].icon} size={18} />
      <Box component="span" sx={{ minWidth: 0 }}>{children}</Box>
    </Box>
  );
}

/** One claim the EOB pays: which of ours, the payer's claim number and status, then its lines. */
function RemitClaimCard({ index, control, canRemove, onRemove }: {
  index: number;
  control: Control<RemitEntryValues>;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const [search, setSearch] = useState('');
  const found = useClaimSearch(search);
  const claimUuid = useWatch({ control, name: `claims.${index}.claim` });
  const notInSystem = useWatch({ control, name: `claims.${index}.notInSystem` });
  const [claimLabel, matchNote, statusCode] = useWatch({ control, name: [`claims.${index}.claimLabel`, `claims.${index}.matchNote`, `claims.${index}.statusCode`] });
  // An uploaded 835 may report Tertiary: keep showing it rather than a blank Status.
  const statusOptions = REMIT_STATUS_OPTIONS.some((s) => s.value === statusCode)
    ? REMIT_STATUS_OPTIONS : CLAIM_STATUS_CODES.filter((s) => s.value === statusCode).concat(REMIT_STATUS_OPTIONS);
  const { errors } = useFormState({ control, name: `claims.${index}.lines` });
  const linesError = errors.claims?.[index]?.lines?.root?.message ?? errors.claims?.[index]?.lines?.message;
  const { lines: claimLines, claim: picked, isLoading, denied } = useClaimLines(claimUuid);
  const lines = useFieldArray({ control, name: `claims.${index}.lines` });
  const { replace } = lines;
  // Lines read from an uploaded 835 are already filled: the picked claim's blank lines must not replace them.
  const filledFor = useRef(lines.fields.length ? claimUuid : '');
  // The picker shows a pre-picked claim only when it is among its options.
  const claimOptions = claimLabel && claimUuid && !found.options.some((o) => o.key === claimUuid)
    ? [{ key: claimUuid, value: claimLabel }, ...found.options] : found.options;

  // A picked claim brings its own lines, blank, once — re-picking another claim starts over.
  useEffect(() => {
    if (!claimUuid || !claimLines || filledFor.current === claimUuid) return;
    filledFor.current = claimUuid;
    replace(linesFrom(claimLines));
  }, [claimUuid, claimLines, replace]);

  return (
    <Box sx={itemCardSx}>
      {matchNote && <Notice tone={notInSystem || matchNote.includes('not on that claim') || matchNote.includes('Needs Review') ? 'warning' : 'success'}>{matchNote}</Notice>}
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
        <Box component="span" sx={{ ...badgeSx, mt: 1 }}>{index + 1}</Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {!notInSystem && (<>
          <Controller
            name={`claims.${index}.claim`}
            control={control}
            render={({ field, fieldState }) => (
              <CustomAutoComplete
                options={claimOptions}
                value={field.value}
                onChange={field.onChange}
                onInputChange={setSearch}
                loading={found.loading}
                placeholder="Select"
                ariaLabel={`Claim ${index + 1}`}
                noOptionsText="No claims match"
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
          {found.denied && <LookupDeniedHint thing="the claims list" />}
          {picked && picked.submission_count === 0 && picked.status !== 'closed' && (
            <Box sx={{ mt: 1 }}>
              <Notice tone="warning">
                {picked.claim_number ?? 'This claim'} was never sent to the payer. Posting this EOB records the payment on it and
                closes it without it ever being submitted — check that this is the claim the EOB pays.
              </Notice>
            </Box>
          )}
          {picked?.status === 'closed' && (
            <Box sx={{ mt: 1 }}>
              <Notice tone="warning">
                {picked.claim_number} is Closed — its balance is already settled. Posting this EOB against it pays it again;
                check that the EOB is not one already posted.
              </Notice>
            </Box>
          )}
          </>)}
        </Box>
        {canRemove && (
          <CustomButton variant="text" size="sm" aria-label={`Remove claim ${index + 1}`} icon={<MaterialSymbol name="delete" size={16} />} onClick={onRemove} />
        )}
      </Box>

      {notInSystem && (
        <Box sx={{ ...fieldGridSx(3), mb: 1.5 }}>
          <Box>
            <CustomLabel label="Patient Name" isRequired />
            <RHFInput<RemitEntryValues> name={`claims.${index}.patientName`} control={control} placeholder="As printed on the EOB" maxLength={128} bgWhite />
          </Box>
          <Box>
            <CustomLabel label="Member ID" />
            <RHFInput<RemitEntryValues> name={`claims.${index}.memberId`} control={control} placeholder="Member ID" maxLength={64} bgWhite />
          </Box>
          <Box>
            <CustomLabel label="Date of Service" />
            <RHFDatePicker<RemitEntryValues> name={`claims.${index}.serviceDate`} control={control} disableFuture />
          </Box>
        </Box>
      )}

      <Box sx={fieldGridSx(2)}>
        <Box>
          <CustomLabel label="Payer Claim Number" />
          <RHFInput<RemitEntryValues> name={`claims.${index}.payerClaimNumber`} control={control} placeholder="Payer ICN" maxLength={64} bgWhite />
        </Box>
        <Box>
          <CustomLabel label="Status" isRequired />
          <RHFSelect<RemitEntryValues> enableDeselect={false} name={`claims.${index}.statusCode`} control={control} placeholder="Select" items={statusOptions} bgWhite />
        </Box>
      </Box>

      {claimUuid && isLoading && <CardSkeleton fields={2} />}
      {denied && <LookupDeniedHint thing="this claim's lines" />}
      {lines.fields.map((line, lineIndex) => (
        <RemitLineRow
          key={line.id}
          claimIndex={index}
          lineIndex={lineIndex}
          control={control}
          onRemove={notInSystem && lines.fields.length > 1 ? () => lines.remove(lineIndex) : undefined}
        />
      ))}
      {linesError && <Typography sx={errorTextSx}>{linesError}</Typography>}
      {notInSystem && (
        <CustomButton variant="text" size="sm" icon={<MaterialSymbol name="add" size={16} />} onClick={() => lines.append(emptyUnmatchedLine())}>
          Add Line
        </CustomButton>
      )}
    </Box>
  );
}

/**
 * One service line: Allowed / Paid, then its adjustments (group + CARC + amount). A line of ours is titled by
 * its claim line; a line of a claim not in the system (no label) takes the EOB's CPT and charge first.
 */
function RemitLineRow({ claimIndex, lineIndex, control, onRemove }: {
  claimIndex: number;
  lineIndex: number;
  control: Control<RemitEntryValues>;
  onRemove?: () => void;
}) {
  const base = `claims.${claimIndex}.lines.${lineIndex}` as const;
  const label = useWatch({ control, name: `${base}.label` });
  const adjustments = useFieldArray({ control, name: `${base}.adjustments` });

  return (
    <Box sx={{ borderTop: `1px solid ${palette.neutral['10']}`, pt: 1.5, mt: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{label || `Line ${lineIndex + 1}`}</Typography>
        {onRemove && (
          <CustomButton variant="text" size="sm" aria-label={`Remove line ${lineIndex + 1}`} icon={<MaterialSymbol name="delete" size={16} />} onClick={onRemove} />
        )}
      </Box>
      {!label && (
        <Box sx={{ ...fieldGridSx(2), mb: 1 }}>
          <Box>
            <CustomLabel label="CPT Code" isRequired />
            <RHFInput<RemitEntryValues> name={`${base}.procCode`} control={control} placeholder="e.g. 45378" maxLength={8} bgWhite />
          </Box>
          <Box>
            <CustomLabel label="Charge ($)" />
            <RHFInput<RemitEntryValues> name={`${base}.charge`} control={control} placeholder="0.00" isDecimal bgWhite />
          </Box>
        </Box>
      )}
      <Box sx={fieldGridSx(2)}>
        <Box>
          <CustomLabel label="Allowed ($)" isRequired />
          <RHFInput<RemitEntryValues> name={`${base}.allowed`} control={control} placeholder="0.00" isDecimal bgWhite />
        </Box>
        <Box>
          <CustomLabel label="Paid ($)" isRequired />
          <RHFInput<RemitEntryValues> name={`${base}.paid`} control={control} placeholder="0.00" isDecimal bgWhite />
        </Box>
      </Box>
      {adjustments.fields.map((adjustment, a) => (
        <Box key={adjustment.id} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr auto' }, gap: 1, alignItems: 'start', mb: 1 }}>
          <RHFSelect<RemitEntryValues> name={`${base}.adjustments.${a}.group`} control={control} placeholder="Select" items={ADJUSTMENT_GROUPS} ariaLabel="Group" bgWhite />
          <RHFInput<RemitEntryValues> name={`${base}.adjustments.${a}.code`} control={control} placeholder="CARC (e.g. 45)" maxLength={8} ariaLabel="Code" bgWhite />
          <RHFInput<RemitEntryValues> name={`${base}.adjustments.${a}.amount`} control={control} placeholder="0.00" isDecimal ariaLabel="Amount" bgWhite />
          <CustomButton variant="text" size="sm" aria-label={`Remove adjustment ${a + 1}`} icon={<MaterialSymbol name="delete" size={16} />} onClick={() => adjustments.remove(a)} />
        </Box>
      ))}
      <CustomButton variant="text" size="sm" icon={<MaterialSymbol name="add" size={16} />} onClick={() => adjustments.append({ group: 'CO', code: '', amount: '' })}>
        Add Adjustment
      </CustomButton>
    </Box>
  );
}
