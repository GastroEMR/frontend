import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { ConfirmationPopUp, CustomButton, CustomDialog, CustomRadio, DataTable, type DataTableColumn } from '../../../components/common';
import { formatPhone } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import type { PatientDetail } from '../../../sdk/schemas';
import { buttonSm, dialogWidth } from './referral-control-styles';
import type { PatientDetailRelations } from '../../patients/types';
import { carrierLabel, chartHasPolicy, compareRows, coverageRows, type MergeRow } from './referral-merge';
import { isMinorDob, type ProcessFormValues } from './referral-process-form-schema';
import {
  actionsSx,
  dialogBodySx,
  ledeSx,
  newPatCardSx,
  newPatFactsSx,
  pickListSx,
} from './referral-process-dialogs-styles';

/** `MM-DD-YYYY`, or blank. */
const usDate = (value: string) => (value && dayjs(value).isValid() ? dayjs(value).format('MM-DD-YYYY') : '');

/** Whose insurance the merged chart keeps: the referral's (added as Primary) or the chart's own. */
type InsuranceChoice = 'referral' | 'chart';

/** Field · in the chart · from the referral; what the override changes is bold. */
const COMPARE_COLUMNS: DataTableColumn<MergeRow>[] = [
  { id: 'field', label: 'Field', width: '28%', render: (row) => row.label },
  { id: 'current', label: 'In the chart', width: '36%', render: (row) => row.current || '—' },
  {
    id: 'incoming',
    label: 'From the referral',
    width: '36%',
    render: (row) => (
      <Box component="span" sx={row.changes ? { fontWeight: 600, color: palette.primary.main } : undefined}>
        {row.incoming}
      </Box>
    ),
  },
];

/* --- Existing patient (same email, or the same child) ----------------------
   The referral's email is already a chart's login, or a minor's name, date of
   birth, sex and phone already match a chart: show that chart beside what the
   referral says, and override only after a Yes. */
export function OverridePatientDialog({
  chart,
  values,
  matchedBy = 'email',
  busy,
  onCancel,
  onConfirm,
}: {
  chart: PatientDetail;
  values: ProcessFormValues;
  /** `identity`: found by Create Patient's duplicate check (name, DOB, sex, phone), not by email. */
  matchedBy?: 'email' | 'identity';
  busy: boolean;
  onCancel: () => void;
  /** `true`: add the referral's policy as the chart's Primary. */
  onConfirm: (useReferralInsurance: boolean) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const rows = compareRows(values, chart);
  const name = `${chart.first_name} ${chart.last_name}`;
  // The insurance is the desk's call: the referral's policy, or what the chart already has.
  const policies = (chart as unknown as PatientDetailRelations).insurances ?? [];
  const primary = policies.find((policy) => policy.coverage_order === 'Primary') ?? policies[0];
  const alreadyOnChart = Boolean(values.insurer) && chartHasPolicy(values, policies);
  const asks = Boolean(values.insurer) && !alreadyOnChart;
  // A chart with no insurance takes the referral's; one with its own waits for a pick.
  const [choice, setChoice] = useState<InsuranceChoice | null>(asks && !policies.length ? 'referral' : null);
  const useReferralInsurance = asks && choice === 'referral';
  const changes = rows.filter((row) => row.changes).length + (useReferralInsurance ? 1 : 0);
  const coverage = coverageRows(values, primary);
  const order = values.coverageOrder || 'Primary';

  return (
    <>
      <CustomDialog title="Existing patient found" open onClose={onCancel} width={dialogWidth("44rem")}>
        <Box sx={dialogBodySx}>
          <Typography sx={ledeSx}>
            {matchedBy === 'identity'
              ? `Patient already exists: ${name} (MRN ${chart.mrn}) has the same Name, Date of Birth, Phone and Sex at Birth.`
              : `${values.email} already belongs to ${name} (MRN ${chart.mrn}).`}{' '}
            {changes
              ? `${changes} detail${changes === 1 ? '' : 's'} on the referral differ from the chart (in bold).`
              : 'Every detail on the referral already matches the chart.'}
          </Typography>
          <DataTable columns={COMPARE_COLUMNS} rows={rows} getRowKey={(row) => row.label} />
          {alreadyOnChart ? (
            <Typography sx={ledeSx}>Insurance: {carrierLabel(values)} with Member ID {values.memberId} is already on the chart.</Typography>
          ) : null}
          {asks ? (
            <>
              <Typography sx={{ ...ledeSx, fontWeight: 600 }}>
                Insurance — {policies.length ? 'the referral\'s policy differs from the chart\'s. Which should the chart use?' : 'the chart has none yet.'}
              </Typography>
              <DataTable columns={COMPARE_COLUMNS} rows={coverage} getRowKey={(row) => row.label} />
              <Box sx={pickListSx} role="radiogroup" aria-label="Insurance to use">
                <CustomRadio
                  checked={choice === 'referral'}
                  label={policies.length ? 'Use the referral\'s insurance' : 'Add the referral\'s insurance'}
                  supportingText={
                    order === 'Primary' && policies.length
                      ? `${carrierLabel(values)} becomes the Primary policy; ${primary?.payer_name || 'the current one'} moves down a rank.`
                      : `${carrierLabel(values)} is added as the ${order} policy.`
                  }
                  onChange={() => setChoice('referral')}
                />
                <CustomRadio
                  checked={choice === 'chart'}
                  label={policies.length ? 'Keep the chart\'s insurance' : 'Do not add insurance'}
                  supportingText={policies.length ? 'The referral\'s policy is not added.' : 'The patient stays self-pay; add a policy from the chart later.'}
                  onChange={() => setChoice('chart')}
                />
              </Box>
            </>
          ) : null}
          <Box sx={actionsSx}>
            <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={onCancel}>
              Cancel
            </CustomButton>
            <CustomButton
              variant="primary"
              size="sm"
              sx={buttonSm}
              loading={busy}
              disabled={asks && !choice}
              onClick={() => (changes ? setConfirming(true) : onConfirm(useReferralInsurance))}
            >
              {changes ? 'Override details' : 'Link to this patient'}
            </CustomButton>
          </Box>
        </Box>
      </CustomDialog>

      <ConfirmationPopUp
        open={confirming}
        title="Override patient details?"
        message={`${changes} detail${changes === 1 ? '' : 's'} on ${name}'s chart will be replaced with the referral's${useReferralInsurance ? `, and its insurance is added as the ${order} policy` : ''}. This cannot be undone from here.`}
        confirmLabel="Yes, override"
        cancelLabel="No"
        loading={busy}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onConfirm(useReferralInsurance);
        }}
      />
    </>
  );
}

/* --- New patient preview ----------------------------------------------------
   No chart has the referral's email: every detail the new chart will get,
   grouped as the Add Patient form asks them, before it is created. */
export function CreatePatientPreviewDialog({
  values,
  busy,
  onBack,
  onCreate,
}: {
  values: ProcessFormValues;
  busy: boolean;
  onBack: () => void;
  onCreate: () => void;
}) {
  const dob = values.dob ? dayjs(values.dob) : null;
  const sections: { title: string; note?: string; facts: [string, string][] }[] = [
    {
      title: 'Identity',
      facts: [
        ['Prefix', values.prefix],
        ['First name', values.firstName],
        ['Middle name', values.middleName],
        ['Last name', values.lastName],
        ['Preferred name', values.preferredName],
        ['MRN', 'Issued on create'],
      ],
    },
    {
      title: 'Demographics',
      facts: [
        ['Date of birth', dob?.isValid() ? `${dob.format('MM-DD-YYYY')} (${dayjs().diff(dob, 'year')} yr)` : ''],
        ['Sex at birth', values.gender],
      ],
    },
    {
      title: 'Contact',
      facts: [
        // Skipped with a note: say so, with the reason, as the chart will.
        ['Mobile number', values.phone ? formatPhone(values.phone) : values.mobileNote && `Not provided — ${values.mobileNote}`],
        ['Email', values.email || (values.emailNote && `Not provided — ${values.emailNote}`)],
      ],
    },
    {
      title: 'Address',
      facts: [
        ['Address line 1', values.address1],
        ['Address line 2', values.address2],
        ['City', values.city],
        ['State', values.state],
        ['ZIP code', values.zip],
        ['Country', values.country || 'United States'],
      ],
    },
    ...(isMinorDob(values.dob)
      ? [
          {
            title: 'Guarantor',
            note: 'The patient is under 18 — the guarantor is the contact of record.',
            facts: [
              ['Relationship', values.guarantorRelationship],
              ['First name', values.guarantorFirst],
              ['Last name', values.guarantorLast],
              ['Cell phone', values.guarantorPhone ? formatPhone(values.guarantorPhone) : ''],
              ['Email', values.guarantorEmail],
              [
                'Address',
                values.guarantorSameAddress
                  ? 'Same as the patient'
                  : [values.guarantorAddress1, values.guarantorCity, values.guarantorState, values.guarantorZip].filter(Boolean).join(', '),
              ],
            ] as [string, string][],
          },
        ]
      : []),
    {
      title: 'Referral',
      note: 'Reason and diagnosis stay with the referral.',
      facts: [
        ['Reason for referral', values.reason],
        ['Diagnosis codes', values.diagnosis],
      ],
    },
    {
      title: 'Insurance',
      note: values.insurer ? `Becomes the chart's ${(values.coverageOrder || 'Primary').toLowerCase()} policy.` : 'None — the patient is created self-pay.',
      facts: values.insurer
        ? [
            ['Insurance carrier', carrierLabel(values)],
            ['Member ID', values.memberId],
            ['Group Number', values.groupNumber],
            ['Coverage order', values.coverageOrder],
            ['Payer type', values.payerType],
            ['Effective start', usDate(values.effectiveStart)],
            ['Effective end', usDate(values.effectiveEnd)],
            ['Relationship to insured', values.relationshipToInsured === 'Other' ? `Other — ${values.relationshipOther}` : values.relationshipToInsured],
            ...(values.relationshipToInsured === 'Self'
              ? []
              : ([
                  ['Subscriber', `${values.subscriberFirst} ${values.subscriberLast}`.trim()],
                  ['Subscriber date of birth', usDate(values.subscriberDob)],
                  ['Subscriber sex', values.subscriberSex],
                  [
                    'Subscriber address',
                    values.subscriberSameAddress
                      ? 'Same as the patient'
                      : [values.subscriberAddress1, values.subscriberAddress2, values.subscriberCity, values.subscriberState, values.subscriberZip].filter(Boolean).join(', '),
                  ],
                ] as [string, string][])),
          ]
        : [],
    },
  ];

  return (
    <CustomDialog title="Create new patient" open onClose={onBack} width={dialogWidth("44rem")}>
      <Box sx={dialogBodySx}>
        <Typography sx={ledeSx}>
          {values.email
            ? `No patient has ${values.email}. Review the new chart before it is created.`
            : 'The referral has no email, so a new patient is created. Review the new chart before it is created.'}
        </Typography>
        {sections.map((section) => (
          <Box key={section.title} sx={newPatCardSx}>
            <h3>{section.title}</h3>
            {section.note ? <Typography sx={{ ...ledeSx, mb: '8px' }}>{section.note}</Typography> : null}
            <Box component="dl" sx={newPatFactsSx}>
              {section.facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || '—'}</dd>
                </div>
              ))}
            </Box>
          </Box>
        ))}
        <Box sx={actionsSx}>
          <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={onBack}>
            Back
          </CustomButton>
          <CustomButton variant="primary" size="sm" sx={buttonSm} loading={busy} onClick={onCreate}>
            Create patient
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
