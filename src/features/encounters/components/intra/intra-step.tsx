import { useState } from 'react';
import { CustomButton, MaterialSymbol, PillTabs } from '../../../../components/common';
import type { EncounterDetail } from '../../../../sdk/schemas';
import PermissionGate from '../../../auth/components/permission-gate';
import { LOGS, type LogKey } from '../../constants/logs';
import { LOG_PERMISSION, PRINT_PROCEDURE_FORMS } from '../../constants/permissions';
import { INTRA_SUBSTEPS, tabsOf, type IntraTab } from '../../constants/steps';
import { pdfFileName, usePdfActions, useSheetJob } from '../../hooks/use-pdf-actions';
import AlertsBand from '../alerts-band';
import DocFrame from '../doc-frame';
import LogPane from '../logs/log-pane';
import IntraPrintSheet from './intra-print-sheet';
import NursingTimesTab from './nursing-times-tab';
import MedInventoryTab from './med-inventory-tab';
import ToRecoveryTab from './to-recovery-tab';

interface IntraStepProps {
  encounter: EncounterDetail;
  tab: IntraTab;
  onTab: (tab: IntraTab) => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
  onRecoverySigned: () => void;
}

const TABS = tabsOf(INTRA_SUBSTEPS);
const TITLE = 'Intra-procedure Management';
const isLogKey = (tab: IntraTab): tab is LogKey & IntraTab => tab in LOGS;

/** Step 2: the eight substeps as a strip over the document — six logs, the cart and the discharge document. */
export default function IntraStep({ encounter, tab, onTab, onError, onSuccess, onRecoverySigned }: IntraStepProps) {
  const readOnly = encounter.status === 'closed';
  const [addSignal, setAddSignal] = useState(0);
  const label = INTRA_SUBSTEPS.find((t) => t.id === tab)?.label ?? INTRA_SUBSTEPS[0].label;
  const pdf = usePdfActions({ onSuccess, onError });
  // The buttons print the open tab only; Print all is the whole record (KAN-1863).
  const sheet = useSheetJob<IntraTab | 'all'>();
  const runPdf = (action: 'print' | 'view' | 'download', scope: IntraTab | 'all' = tab) =>
    pdf.run(action, () => sheet.make(scope), pdfFileName(scope === 'all' ? TITLE : `${TITLE} ${label}`, encounter.patient.mrn));
  const add = <CustomButton size="sm" icon={<MaterialSymbol name="add" size={16} />} onClick={() => setAddSignal((n) => n + 1)}>{isLogKey(tab) ? LOGS[tab].addLabel : 'Add medication'}</CustomButton>;
  return (
    <DocFrame
      title={TITLE} subtitle={label} role="RN" alerts={<AlertsBand encounter={encounter} />} busy={pdf.action !== null} pdfAction={pdf.action}
      onPrint={() => void runPdf('print')} onView={() => void runPdf('view')} onDownload={() => void runPdf('download')}
      trailing={(
        <PermissionGate permission={PRINT_PROCEDURE_FORMS}>
          <CustomButton variant="outline" size="sm" disabled={pdf.action !== null} onClick={() => void runPdf('print', 'all')}>Print all</CustomButton>
        </PermissionGate>
      )}
      // The cart is the practice's inventory, not this encounter's log: its add is not gated here.
      primary={isLogKey(tab) && tab !== 'times' && !readOnly ? <PermissionGate permission={LOG_PERMISSION[tab]}>{add}</PermissionGate> : tab === 'med-inventory' ? add : undefined}
      tabs={<PillTabs value={tab} onChange={onTab} options={TABS} ariaLabel="Intra-procedure substeps" />}
    >
      {tab === 'times' ? (
        // KAN-2098: Nursing Times, edited in place — no Record time button.
        <NursingTimesTab key={tab} encounter={encounter} readOnly={readOnly} onError={onError} onSuccess={onSuccess} />
      ) : isLogKey(tab) ? (
        <LogPane key={tab} encounter={encounter} logKey={tab} readOnly={readOnly} onError={onError} onSuccess={onSuccess} addSignal={addSignal} />
      ) : tab === 'med-inventory' ? (
        <MedInventoryTab key={tab} onSuccess={onSuccess} onError={onError} addSignal={addSignal} />
      ) : (
        <ToRecoveryTab encounter={encounter} onError={onError} onSuccess={onSuccess} onSigned={onRecoverySigned} />
      )}
      {sheet.job && (
        <IntraPrintSheet
          encounter={encounter}
          scope={sheet.job}
          title={sheet.job === 'all' ? TITLE : `${TITLE} · ${label}`}
          onDone={sheet.done}
        />
      )}
    </DocFrame>
  );
}
