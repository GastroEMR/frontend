import { TEXT_THREADS, textStatus, useTextAgent } from '../../communication/hooks/use-text-agent';
import { VOICE_CALLS, callStatus, useVoiceCalls } from '../../communication/hooks/use-voice-calls';
import { VOICEMAILS, useVoicemail, voicemailStatus } from '../../communication/hooks/use-voicemail';
import { AGENT_FAXES, agentStatus, unseenFaxes, useFaxAgent } from '../../referrals/hooks/use-fax-agent';
import { COVERAGE_VISITS, coverageStatus, unseenEstimates, useCoverageRun } from '../../schedule/hooks/use-coverage-run';
import { ORDERS, useProcedureOrders } from '../../schedule/hooks/use-procedure-orders';
import { CHECK_INS, statusOf, useSelfCheckIn } from '../../schedule/hooks/use-self-check-in';
import { OUTREACH_PATIENTS, useRecallOutreach } from '../../tasks/hooks/use-recall-outreach';
import { modeOf } from '../../settings/hooks/use-ai-agents';
import type { MaterialSymbolName } from '../../../components/common';

export interface AgentApproval { label: string; count: number; to: string; icon: MaterialSymbolName; /** Done by the agent alone: nothing to approve, a person only has to look at it. */ look?: boolean }
/** The agent of each line, as Settings > AI Agents names it. */
type Line = AgentApproval & { agent: string };

/**
 * What the agents have ready for a person to approve, one line per screen, then what an agent did alone and nobody has
 * looked at yet. A design on the dummy data: on the real API
 * every list is empty, so the card is not drawn.
 */
export function useAgentApprovals(): Line[] {
  const fax = useFaxAgent().state;
  const voicemail = useVoicemail().state;
  const calls = useVoiceCalls().state;
  const texts = useTextAgent().state;
  const coverage = useCoverageRun().state;
  const orders = useProcedureOrders();
  const checkIn = useSelfCheckIn();
  const recall = useRecallOutreach().state;
  const lines: Line[] = [
    { agent: 'fax', label: 'Faxes to file', icon: 'description', to: '/referrals', count: AGENT_FAXES.filter((item) => ['review', 'part'].includes(agentStatus(item, fax))).length },
    { agent: 'insurance', label: 'Estimates to send', icon: 'payments', to: '/schedule/coverage', count: COVERAGE_VISITS.filter((visit) => ['review', 'changed'].includes(coverageStatus(visit, coverage))).length },
    { agent: 'recall', label: 'Recall batch to start', icon: 'mail', to: '/task-management?tab=recalls', count: OUTREACH_PATIENTS.length && !recall.approvedAt ? 1 : 0 },
    { agent: 'voicemail', label: 'Voicemail texts to send', icon: 'mic', to: '/communications/voicemail', count: VOICEMAILS.filter((message) => voicemailStatus(message, voicemail) === 'review').length },
    { agent: 'voice', label: 'Held call times to confirm', icon: 'mic', to: '/communications/calls', count: VOICE_CALLS.filter((call) => callStatus(call, calls) === 'hold').length },
    { agent: 'reschedule', label: 'Visit moves to approve', icon: 'event', to: '/communications/texts', count: TEXT_THREADS.filter((thread) => textStatus(thread, texts) === 'approve').length },
    { agent: 'procedures', label: 'Procedure times to send', icon: 'event', to: '/schedule/procedures', count: ORDERS.filter((order) => orders.statusOf(order) === 'ready').length },
    { agent: 'check-in', label: 'New insurance cards', icon: 'how_to_reg', to: '/schedule/self-check-in', count: CHECK_INS.filter((visit) => statusOf(visit, checkIn.progressOf(visit)) === 'approve').length },
  ];
  // What was done alone still needs a person after its agent is set back to staff or turned off.
  const unseen: Line[] = [
    { agent: 'fax', label: 'Filed by the agent, not looked at', icon: 'visibility', to: '/referrals', count: unseenFaxes(fax), look: true },
    { agent: 'insurance', label: 'Estimates sent by the agent, not looked at', icon: 'visibility', to: '/schedule/coverage', count: unseenEstimates(coverage), look: true },
  ];
  return [...lines.filter(({ agent }) => modeOf(agent) !== 'off'), ...unseen].filter(({ count }) => count > 0);
}
