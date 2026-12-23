import { useState } from 'react';
import { PillTabs } from '../../../../components/common';
import { defaultReportKind, type ReportKind } from '../../hooks/use-procedure-report';
import ReportForm, { type ReportFormProps } from './report-form';

const TABS = [
  { value: 'colonoscopy', label: 'Colonoscopy' },
  { value: 'egd', label: 'EGD' },
  { value: 'sigmoidoscopy', label: 'Sigmoidoscopy' },
] as const satisfies readonly { value: ReportKind; label: string }[];

/**
 * The Procedure step's report tabs: each kind is its own report (findings, biopsies, signature), so a
 * bidirectional case documents EGD and colonoscopy side by side. Opens on the report last saved (a draft
 * counts), else on the encounter's own kind.
 */
export default function ReportTabs(props: Omit<ReportFormProps, 'kind'>) {
  const [kind, setKind] = useState<ReportKind>(() => (props.encounter.report_kind as ReportKind | null) ?? defaultReportKind(props.encounter));
  // Under the report's header row, like the other steps' substep strips.
  return <ReportForm key={kind} kind={kind} tabs={<PillTabs value={kind} options={TABS} onChange={setKind} ariaLabel="Report type" />} {...props} />;
}
