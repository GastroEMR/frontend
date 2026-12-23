import { useState } from 'react';
import { Box, LinearProgress, Typography } from '@mui/material';
import {
  CardSkeleton,
  ConfirmationPopUp,
  CustomButton,
  CustomCheckbox,
  CustomDialog,
  CustomFileUpload,
  CustomTextArea,
  MaterialSymbol,
} from '../../../../components/common';
import type { FileItem } from '../../../../components/common/custom-fileupload/custom-fileupload';
import { formatDate } from '../../../../lib/formatters';
import type { Appeal } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { usePermissionCheck } from '../../../auth/hooks/use-permissions';
import { appealPdf, useClaimAppeal } from '../../hooks/use-appeals';
import { useClaimEditor, useClaimSideWrites } from '../../hooks/use-claims';
import { apiMessage, runWrite } from '../billing-format';
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES } from '../claims/claims-data';
import { mutedTextSx, sectionSx, sectionTitleSx } from '../claims/claim-editor-styles';
import { APPEAL_STATUS_LABEL } from './appeals-data';

/**
 * The claim's appeal, written in the app: draft it (the letter comes filled from the claim and the payer's
 * denial), edit the letter, tick the claim's files to send as evidence (or upload one), then print the packet —
 * letter and evidence as one PDF — and mail it. Mark as Mailed moves the claim to Appeal 1; Withdraw drops a
 * draft or takes a mailed appeal back.
 */
export default function AppealDialog({ claimUuid, onClose, success, error }: {
  claimUuid: string;
  onClose: () => void;
  success: (message: string) => void;
  error: (message: string) => void;
}) {
  const { appeal, isLoading, error: loadError, draft, save, mail, withdraw } = useClaimAppeal(claimUuid);
  const { claim } = useClaimEditor(claimUuid);
  const title = `Appeal${claim?.claim_number ? ` — ${claim.claim_number}` : ''}`;
  const run = (write: () => Promise<string>) => runWrite(write, success, error);

  const start = () => run(async () => {
    await draft.mutateAsync({ uuid: claimUuid });
    return 'Appeal drafted. Review the letter and pick the evidence.';
  });

  return (
    <CustomDialog title={title} open onClose={onClose} width={{ xs: '100%', lg: 900 }}>
      {isLoading && <CardSkeleton fields={8} />}
      {loadError && <Typography role="alert" sx={{ fontSize: 14, color: palette.negative.main }}>{apiMessage(loadError)}</Typography>}
      {!isLoading && !loadError && !appeal && (
        <Box>
          <Typography sx={{ ...mutedTextSx, mb: 2 }}>
            This claim has no open appeal. Drafting one fills the letter from the claim and the payer&apos;s denial; nothing is sent until you mail it.
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <CustomButton variant="outline" onClick={onClose}>Cancel</CustomButton>
            <PermissionGate permission="billing.create_appeal">
              <CustomButton loading={draft.isPending} onClick={() => void start()}>Draft Appeal</CustomButton>
            </PermissionGate>
          </Box>
        </Box>
      )}
      {appeal && (
        <AppealForm
          key={`${appeal.uuid}-${appeal.status}`}
          appeal={appeal}
          attachments={claim?.attachments ?? []}
          claimUuid={claimUuid}
          busy={save.isPending || mail.isPending || withdraw.isPending}
          onSave={(data) => save.mutateAsync({ uuid: appeal.uuid, data })}
          onMail={() => run(async () => { await mail.mutateAsync({ uuid: appeal.uuid }); return 'Appeal marked as mailed. The claim is now in Appeal 1.'; })}
          onWithdraw={() => run(async () => { await withdraw.mutateAsync({ uuid: appeal.uuid }); onClose(); return 'Appeal withdrawn.'; })}
          onClose={onClose}
          success={success}
          error={error}
        />
      )}
    </CustomDialog>
  );
}

type Attachment = Appeal['evidence'][number];

function AppealForm({ appeal, attachments, claimUuid, busy, onSave, onMail, onWithdraw, onClose, success, error }: {
  appeal: Appeal;
  attachments: readonly Attachment[];
  claimUuid: string;
  busy: boolean;
  onSave: (data: { letter: string; evidence: string[] }) => Promise<unknown>;
  onMail: () => Promise<boolean>;
  onWithdraw: () => Promise<boolean>;
  onClose: () => void;
  success: (message: string) => void;
  error: (message: string) => void;
}) {
  const can = usePermissionCheck();
  const editable = appeal.status === 'draft' && can('billing.create_appeal');
  const [letter, setLetter] = useState(appeal.letter);
  const [evidence, setEvidence] = useState<string[]>(appeal.evidence.map((file) => file.uuid));
  const [confirm, setConfirm] = useState<'mail' | 'withdraw' | null>(null);
  const [printing, setPrinting] = useState<'download' | 'print' | null>(null);
  // Files on their way to the claim, each with its own bar until the API answers.
  const [uploading, setUploading] = useState<{ id: string; name: string }[]>([]);
  const { upload } = useClaimSideWrites(claimUuid);
  const dirty = letter !== appeal.letter
    || evidence.length !== appeal.evidence.length || appeal.evidence.some((file) => !evidence.includes(file.uuid));
  // Uploads land on the claim; the ones made here are ticked straight away.
  const files = [...attachments, ...appeal.evidence.filter((file) => !attachments.some((a) => a.uuid === file.uuid))];

  /** The server builds the PDF and records the mailing from what it holds, so unsaved edits go first. */
  const saveIfDirty = async () => { if (dirty) await onSave({ letter, evidence }); };

  const saveDraft = () => runWrite(async () => { await onSave({ letter, evidence }); return 'Appeal draft saved.'; }, success, error);

  const packet = (action: 'download' | 'print') => {
    setPrinting(action);
    void runWrite(async () => {
      await saveIfDirty();
      await appealPdf(appeal, action);
      return action === 'print' ? 'Appeal opened for printing.' : 'Appeal downloaded.';
    }, success, error).finally(() => setPrinting(null));
  };

  /** Each picked file uploads on its own: one failing leaves the others attached. */
  const addFile = (item: FileItem) => {
    setUploading((current) => [...current, { id: item.id, name: item.name }]);
    void runWrite(async () => {
      // The SDK types a multipart file as its binary string; the mutator sends the File as is.
      const { data } = await upload.mutateAsync({ uuid: claimUuid, data: { file: item.file as unknown as string } });
      setEvidence((current) => [...current, data.uuid]);
      return `${data.file_name} attached as evidence.`;
    }, success, error).finally(() => setUploading((current) => current.filter((file) => file.id !== item.id)));
  };

  return (
    <Box>
      <Box sx={{ maxHeight: '65vh', overflowY: 'auto', pr: 1 }}>
        <Typography sx={{ ...mutedTextSx, mb: 2 }}>
          {APPEAL_STATUS_LABEL[appeal.status]}
          {appeal.mailed_at ? ` on ${formatDate(appeal.mailed_at)}` : ` · drafted ${formatDate(appeal.created_at)}`}
          {appeal.created_by_name ? ` by ${appeal.created_by_name}` : ''}
          {' · '}{appeal.claim.payer_name || 'Payer'} · {appeal.claim.patient_name}
        </Typography>

        <Box sx={sectionSx}>
          <Typography sx={sectionTitleSx}>Appeal Letter</Typography>
          {editable ? (
            <CustomTextArea
              name="appeal-letter"
              ariaLabel="Appeal letter"
              placeholder="The appeal letter"
              value={letter}
              minRow={14}
              maxRow={24}
              maxLength={20000}
              onChange={(event) => setLetter(event.target.value)}
            />
          ) : (
            <Box sx={{ whiteSpace: 'pre-wrap', fontSize: 14, color: palette.text.primary, border: `1px solid ${palette.stroke['02']}`, borderRadius: 1, p: 2 }}>
              {appeal.letter}
            </Box>
          )}
        </Box>

        <Box sx={sectionSx}>
          <Typography sx={sectionTitleSx}>Evidence</Typography>
          {!files.length && <Typography sx={{ ...mutedTextSx, mb: 1 }}>No files on this claim yet.</Typography>}
          {editable ? files.map((file) => (
            <CustomCheckbox
              key={file.uuid}
              label={file.file_name}
              checked={evidence.includes(file.uuid)}
              onChange={(checked) => setEvidence((current) => (checked ? [...current, file.uuid] : current.filter((uuid) => uuid !== file.uuid)))}
            />
          )) : appeal.evidence.map((file) => (
            <Typography key={file.uuid} sx={{ fontSize: 14, color: palette.text.primary }}>• {file.file_name}</Typography>
          ))}
          {uploading.map((file) => (
            <Box key={file.id} sx={{ py: 0.75 }}>
              <Typography sx={{ ...mutedTextSx, mb: 0.5 }}>Uploading {file.name}…</Typography>
              <LinearProgress
                aria-label={`Uploading ${file.name}`}
                sx={{
                  height: 6, borderRadius: '999px', backgroundColor: palette.neutral['10'],
                  '& .MuiLinearProgress-bar': { borderRadius: '999px', backgroundColor: palette.primary.main },
                }}
              />
            </Box>
          ))}
          {editable && (
            <Box sx={{ mt: 1.5 }}>
              <CustomFileUpload
                type="drag-drop"
                accept={ATTACHMENT_ACCEPT}
                multiple
                maxFiles={20}
                maxFileSize={ATTACHMENT_MAX_BYTES}
                showFileList={false}
                onFileAdd={addFile}
                // The list is hidden, so a file refused for its size or type says so here.
                onFilesChange={(items) => items.filter((item) => item.error).forEach((item) => error(`${item.name}: ${item.error}`))}
                placeholder="Drop files to attach, or click to browse"
                helperText="PDF, PNG or JPEG, up to 5 MB each. You can pick several at once; each is saved on the claim and ticked as evidence."
              />
            </Box>
          )}
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1, pt: 2 }}>
        {appeal.status !== 'withdrawn' && can('billing.create_appeal') && (
          <CustomButton variant="outline" disabled={busy} onClick={() => setConfirm('withdraw')}>Withdraw</CustomButton>
        )}
        <Box sx={{ flex: 1 }} />
        <CustomButton variant="outline" disabled={busy} onClick={onClose}>Close</CustomButton>
        {editable && (
          <CustomButton variant="outline" disabled={busy || !!uploading.length} loading={busy && !confirm} onClick={() => void saveDraft()}>
            Save Draft
          </CustomButton>
        )}
        <CustomButton
          variant="outline"
          icon={<MaterialSymbol name="download" size={16} />}
          disabled={busy || printing === 'print'}
          loading={printing === 'download'}
          onClick={() => packet('download')}
        >
          Download PDF
        </CustomButton>
        <CustomButton
          variant="outline"
          icon={<MaterialSymbol name="print" size={16} />}
          disabled={busy || printing === 'download'}
          loading={printing === 'print'}
          onClick={() => packet('print')}
        >
          Print
        </CustomButton>
        {editable && (
          <CustomButton disabled={busy || !!uploading.length || !letter.trim()} onClick={() => setConfirm('mail')}>Mark as Mailed</CustomButton>
        )}
      </Box>

      {confirm && (
        <ConfirmationPopUp
          open
          title={confirm === 'mail' ? 'Mark Appeal as Mailed?' : 'Withdraw Appeal?'}
          message={confirm === 'mail'
            ? `Confirm the appeal letter and its ${evidence.length} evidence file(s) were mailed to ${appeal.claim.payer_name || 'the payer'}. The claim moves to Appeal 1 and the appeal can no longer be edited.`
            : appeal.status === 'mailed'
              ? 'The appeal is withdrawn and the claim goes back to the status it had before.'
              : 'The draft is discarded. You can start a new appeal later.'}
          confirmLabel={confirm === 'mail' ? 'Mark as Mailed' : 'Withdraw'}
          destructive={confirm === 'withdraw'}
          loading={busy}
          onConfirm={() => void (async () => {
            if (confirm === 'mail') {
              const saved = await runWrite(async () => { await saveIfDirty(); return 'Appeal saved.'; }, () => undefined, error);
              if (saved) await onMail();
            } else await onWithdraw();
            setConfirm(null);
          })()}
          onClose={() => setConfirm(null)}
        />
      )}
    </Box>
  );
}
