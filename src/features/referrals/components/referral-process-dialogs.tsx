import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  CustomButton,
  CustomCheckbox,
  CustomDialog,
  CustomRadio,
} from '../../../components/common';
import { DOCUMENT_TYPES } from '../data/referrals-mock-data';
import type { DirectoryPatient } from '../types';
import { TonePill } from './referral-badges';
import { buttonMd, buttonSm, dialogWidth } from './referral-control-styles';
import {
  actionsSx,
  classifyLabelSx,
  dialogBodySx,
  ledeSx,
  matchNameSx,
  matchSubSx,
  newPatCardSx,
  newPatFactsSx,
  pickListSx,
  pickRowSx,
} from './referral-process-dialogs-styles';

/* --- Matching records found ------------------------------------------------
   A patient the directory already knows must not be duplicated, so the answer
   is asked rather than assumed — and neither path is the default. */
export function MatchDialog({
  candidates,
  firstName,
  lastName,
  dob,
  onCancel,
  onCreateNew,
  onUse,
}: {
  candidates: DirectoryPatient[];
  firstName: string;
  lastName: string;
  dob: string;
  onCancel: () => void;
  onCreateNew: () => void;
  onUse: (mrn: string) => void;
}) {
  const [picked, setPicked] = useState(candidates[0]?.mrn ?? '');
  const name = `${firstName} ${lastName}`.trim();

  return (
    <CustomDialog title="Matching records found" open onClose={onCancel} width={dialogWidth("52rem")}>
      <Box sx={dialogBodySx}>
        <Typography sx={ledeSx}>
          {candidates.length === 1
            ? `One record in the directory looks like ${name}. Use it, or create a new profile.`
            : `${candidates.length} records in the directory look like ${name}. Choose the right one, or create a new profile.`}
        </Typography>

        <Box role="radiogroup" aria-label="Matching patients" sx={pickListSx}>
          {candidates.map((patient) => (
            <Box
              key={patient.mrn}
              sx={pickRowSx(picked === patient.mrn)}
              onClick={() => setPicked(patient.mrn)}
            >
              <CustomRadio
                checked={picked === patient.mrn}
                showText={false}
                onChange={() => setPicked(patient.mrn)}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box component="strong" sx={matchNameSx}>
                  {patient.name}
                </Box>
                <Box component="span" sx={matchSubSx}>
                  MRN {patient.mrn} · DOB {patient.dob} · {patient.phone}
                </Box>
              </Box>
              <TonePill
                tone={patient.dob === dob ? 'success' : 'warning'}
                label={patient.dob === dob ? 'DOB matches' : 'DOB differs'}
              />
            </Box>
          ))}
        </Box>

        <Box sx={actionsSx}>
          <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={onCancel}>
            Cancel
          </CustomButton>
          <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={onCreateNew}>
            Create new patient instead
          </CustomButton>
          <CustomButton variant="primary" size="sm" sx={buttonSm} onClick={() => onUse(picked)}>
            Use selected record
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}

/* --- Create new patient ---------------------------------------------------- */
export function NewPatientDialog({
  name,
  dob,
  phone,
  onCancel,
  onContinue,
}: {
  name: string;
  dob: string;
  phone: string;
  onCancel: () => void;
  onContinue: () => void;
}) {
  return (
    <CustomDialog title="Create new patient profile" open onClose={onCancel} width={dialogWidth("34rem")}>
      <Box sx={dialogBodySx}>
        <Typography sx={ledeSx}>
          No matching patient record was found. Create a new profile to continue with registration and document
          processing.
        </Typography>

        <Box sx={newPatCardSx}>
          <h3>Patient details</h3>
          <Box component="dl" sx={newPatFactsSx}>
            <div>
              <dt>Patient name</dt>
              <dd>{name || '—'}</dd>
            </div>
            <div>
              <dt>DOB</dt>
              <dd>{dob || '—'}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{phone || '—'}</dd>
            </div>
          </Box>
        </Box>

        <Box sx={actionsSx}>
          <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={onCancel}>
            Cancel
          </CustomButton>
          <CustomButton variant="primary" size="md" sx={buttonMd} onClick={onContinue}>
            Continue
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}

/* --- Document classification ------------------------------------------------
   The tick decides what is filed to the chart; "Detected" marks what the
   classifier already believes is in the pages. */
export function ClassifyDialog({
  detected,
  onBack,
  onAdd,
  onEmpty,
}: {
  detected: ReadonlySet<string>;
  onBack: () => void;
  onAdd: (labels: string[]) => void;
  onEmpty: () => void;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set(detected));

  const toggle = (id: string, checked: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  const add = () => {
    if (!picked.size) {
      onEmpty();
      return;
    }
    onAdd(DOCUMENT_TYPES.filter((t) => picked.has(t.id)).map((t) => t.label));
  };

  return (
    <CustomDialog title="Select the document types to upload" open onClose={onBack} width={dialogWidth("34rem")}>
      <Box sx={dialogBodySx}>
        <Box sx={pickListSx}>
          {DOCUMENT_TYPES.map((type) => (
            <Box
              key={type.id}
              sx={pickRowSx(picked.has(type.id))}
              onClick={() => toggle(type.id, !picked.has(type.id))}
            >
              <CustomCheckbox
                checked={picked.has(type.id)}
                showText={false}
                onChange={(checked) => toggle(type.id, checked)}
              />
              <Box component="span" sx={classifyLabelSx}>
                {type.label}
              </Box>
              {detected.has(type.id) ? <TonePill tone="info" label="Detected" /> : null}
            </Box>
          ))}
        </Box>

        <Box sx={actionsSx}>
          <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={onBack}>
            Back
          </CustomButton>
          <CustomButton variant="primary" size="md" sx={buttonMd} onClick={add}>
            Add to patient chart
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
