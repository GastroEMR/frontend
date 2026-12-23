import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CustomButton,
  CustomDialog,
  CustomFileUpload,
  CustomInput,
  CustomLabel,
  CustomSelect,
  CustomTextArea,
  MaterialSymbol,
} from '../../../components/common';
import type { FileItem } from '../../../components/common/custom-fileupload/custom-fileupload';
import dayjs from '../../../lib/dayjs';
import { isEmail, msg } from '../../../lib/field-schemas';
import { DATE_FORMAT, formatDate } from '../../../lib/formatters';
import type { RecallSend, RoutesEnum } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { patientName } from '../constants/tasks-constants';
import type { Recall } from '../types';

const ROUTES = [{ value: 'both', label: 'Both' }, { value: 'email', label: 'Email' }, { value: 'fax', label: 'Fax' }];
const MAX_FILES = 10;
const MAX_MB = 25; // ponytail: SRFAX_MAX_FILE_SIZE_MB's default; the server refuses past its own setting

/** The recall letter as editable text — the printed sheet's wording (`recall-letter-sheet`). */
function recallLetterText(recall: Recall): string {
  const provider = recall.provider?.full_name;
  return [
    dayjs().format(DATE_FORMAT), '',
    `Dear ${patientName(recall.patient)},`, '',
    `Our records show you are due for ${recall.recall_type.activity || recall.recall_type.name}${provider ? ` with ${provider}` : ''} around ${formatDate(recall.due_date)}.`,
    ...(recall.note ? ['', recall.note] : []), '',
    'Please call the office to schedule your appointment. If you have already booked, thank you — no further action is needed.', '',
    'Sincerely,', provider ?? 'The care team',
  ].join('\n');
}

const faxDigits = (value: string) => value.replace(/\D/g, '');
const isFax = (value: string) => { const d = faxDigits(value); return d.length === 10 || (d.length === 11 && d.startsWith('1')); };

export interface RecallSendDialogProps {
  recall: Recall | null;
  onClose: () => void;
  /** Sends; resolves to an error to show (the dialog stays open), or null when done. */
  onSend: (data: RecallSend) => Promise<string | null>;
}

/** Send letter: way of media (email / fax / both), where to, the letter text (editable) and PDF attachments. */
export default function RecallSendDialog({ recall, onClose, onSend }: RecallSendDialogProps) {
  return (
    <CustomDialog open={recall !== null} onClose={onClose} title="Send letter" width={{ xs: '96vw', sm: 720 }}>
      {/* Keyed so each recall starts from its own prefilled values. */}
      {recall && <SendForm key={recall.uuid} recall={recall} onClose={onClose} onSend={onSend} />}
    </CustomDialog>
  );
}

function SendForm({ recall, onClose, onSend }: { recall: Recall; onClose: () => void; onSend: RecallSendDialogProps['onSend'] }) {
  // A patient registered without an email ("Skip & add note") starts on fax.
  const [routes, setRoutes] = useState<RoutesEnum>(recall.patient.email ? 'both' : 'fax');
  const [email, setEmail] = useState(recall.patient.email ?? '');
  const [fax, setFax] = useState('');
  const [subject, setSubject] = useState(`Recall reminder — ${recall.recall_type.activity || recall.recall_type.name}`);
  const [body, setBody] = useState(() => recallLetterText(recall));
  const [files, setFiles] = useState<FileItem[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const byEmail = routes !== 'fax';
  const byFax = routes !== 'email';

  const send = async () => {
    const found: Record<string, string> = {};
    if (byEmail && !email.trim()) found.email = msg.required('Email');
    else if (byEmail && !isEmail(email.trim())) found.email = msg.invalid('Email');
    if (byFax && !fax.trim()) found.fax = msg.required('Fax number');
    else if (byFax && !isFax(fax)) found.fax = msg.invalid('Fax number');
    if (!subject.trim()) found.subject = msg.required('Subject');
    if (!body.trim()) found.body = msg.required('Content');
    if (files.some((f) => f.error)) found.files = 'Remove the files that cannot be attached.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError('');
    try {
      const problem = await onSend({
        routes,
        email: byEmail ? email.trim() : undefined,
        fax: byFax ? fax : undefined,
        subject: subject.trim(),
        body,
        files: files.map((f) => f.file),
      });
      if (problem) setError(problem); else onClose();
    } finally {
      setBusy(false);
    }
  };

  const clear = (key: string) => setErrors((e) => ({ ...e, [key]: '' }));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
        <Box>
          <CustomLabel label="Way of media" isRequired />
          <CustomSelect enableDeselect={false} name="routes" placeholder="Select" items={ROUTES} value={routes} onChange={(e) => setRoutes(e.target.value as RoutesEnum)} />
        </Box>
        {byEmail && (
          <Box>
            <CustomLabel label="Email" isRequired />
            <CustomInput name="email" placeholder="Enter email" isEmail value={email} onChange={(e) => { setEmail(e.target.value); clear('email'); }} hasError={Boolean(errors.email)} errorMessage={errors.email} />
          </Box>
        )}
        {byFax && (
          <Box>
            <CustomLabel label="Fax number" isRequired />
            <CustomInput name="fax" placeholder="(000) 000-0000" phone value={fax} onChange={(e) => { setFax(e.target.value); clear('fax'); }} hasError={Boolean(errors.fax)} errorMessage={errors.fax} />
          </Box>
        )}
      </Box>
      <Box>
        <CustomLabel label="Subject" isRequired />
        <CustomInput name="subject" placeholder="Subject" maxLength={255} value={subject} onChange={(e) => { setSubject(e.target.value); clear('subject'); }} hasError={Boolean(errors.subject)} errorMessage={errors.subject} />
      </Box>
      <Box>
        <CustomLabel label="Content" isRequired />
        <CustomTextArea name="body" placeholder="Letter" minRow={12} value={body} onChange={(e) => { setBody(e.target.value); clear('body'); }} hasError={Boolean(errors.body)} errorMessage={errors.body} />
      </Box>
      <Box>
        <CustomLabel label="Attachments" />
        <CustomFileUpload
          type="drag-drop"
          multiple
          accept=".pdf,application/pdf"
          maxFiles={MAX_FILES}
          maxFileSize={MAX_MB * 1024 * 1024}
          files={files}
          onFilesChange={(next) => { setFiles(next); clear('files'); }}
          placeholder="Drag & drop PDFs here, or click to select"
          helperText={`PDF only — up to ${MAX_FILES} files, ${MAX_MB} MB each.`}
          hasError={Boolean(errors.files)}
          errorMessage={errors.files}
        />
      </Box>
      {error && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{error}</Typography>}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
        <CustomButton variant="outline" onClick={onClose} disabled={busy}>Cancel</CustomButton>
        <CustomButton icon={<MaterialSymbol name="send" size={16} />} loading={busy} onClick={() => void send()}>Send</CustomButton>
      </Box>
    </Box>
  );
}
