import type { ClaimDetail, ClaimStatusEnum } from '../../../../sdk/schemas';
import { asStrings, money } from '../billing-format';
import { CARC } from '../remits/remit-summary';

/** The claim page's sections an issue can point at (their element ids). */
export type IssueSection =
  | 'claim-patient' | 'claim-insurance' | 'claim-service' | 'claim-providers' | 'claim-icd' | 'claim-cpt' | 'claim-other';

export const ISSUE_SECTION_LABEL: Record<IssueSection, string> = {
  'claim-patient': 'Patient Details',
  'claim-insurance': 'Insurance Details',
  'claim-service': 'Service Details',
  'claim-providers': 'Provider Details',
  'claim-icd': 'ICD Codes',
  'claim-cpt': 'CPT Codes',
  'claim-other': 'Claim - Other Details',
};

/** Denial reasons (CARC) whose fix lives in one section. */
const CARC_SECTION: Record<string, IssueSection> = {
  4: 'claim-cpt', 6: 'claim-cpt', 7: 'claim-cpt', 96: 'claim-cpt', 97: 'claim-cpt', 182: 'claim-cpt', 204: 'claim-cpt',
  11: 'claim-icd', 50: 'claim-icd', 167: 'claim-icd',
  5: 'claim-service', 15: 'claim-service', 29: 'claim-service', 197: 'claim-service', 198: 'claim-service',
  22: 'claim-insurance', 26: 'claim-insurance', 27: 'claim-insurance', 31: 'claim-insurance', 32: 'claim-insurance',
  33: 'claim-insurance', 109: 'claim-insurance', 200: 'claim-insurance',
  52: 'claim-providers', 170: 'claim-providers', 171: 'claim-providers', 185: 'claim-providers', B7: 'claim-providers',
  18: 'claim-other',
};

/** A clearing-house or payer message → its section, by what it names; first match wins. */
const KEYWORD_SECTION: [RegExp, IssueSection][] = [
  [/\b(insured|member|subscriber|policy|eligib\w*|coverage|payer id|group (number|no)|relationship)\b/i, 'claim-insurance'],
  [/\b(procedure|cpt|hcpcs|modifiers?|units?|ncci|line item|ndc)\b/i, 'claim-cpt'],
  [/\b(diagnos\w*|icd|dx)\b/i, 'claim-icd'],
  [/\b(npi|providers?|taxonomy|tax id|ein|rendering|referring)\b/i, 'claim-providers'],
  [/\b(date of service|dos|place of service|pos|prior auth\w*|authori[sz]ation|facility|location)\b/i, 'claim-service'],
  [/\b(patient|birth|dob|gender|sex|address|zip)\b/i, 'claim-patient'],
];

export const sectionOf = (message: string): IssueSection | null =>
  KEYWORD_SECTION.find(([pattern]) => pattern.test(message))?.[1] ?? null;

export interface ClaimIssue {
  message: string;
  codes: string[];
  section: IssueSection | null;
}

export type IssueKind = 'ch_rejected' | 'ch_warnings' | 'rejected' | 'denied' | 'partially_denied';

export interface ClaimIssues {
  kind: IssueKind;
  issues: ClaimIssue[];
  /** When the payer / clearing house last said so. */
  at: string | null;
  source: string;
}

const UPLOAD_REJECTED = 'Rejected on upload: ';
const PAID: readonly ClaimStatusEnum[] = ['processed', 'closed'];

/**
 * What is wrong with the claim now, in the payer's or clearing house's words: a rejection's messages
 * from the latest send, or what the latest ERA denied, line by line. Null when nothing is.
 */
export function claimIssues(claim: Pick<ClaimDetail, 'status' | 'events' | 'payer_denials'>): ClaimIssues | null {
  if (claim.status === 'ch_accepted') {
    // Accepted by the clearing house, but it still warned about the latest send (Claim.MD lists such a claim as Rejected).
    const latestSend = claim.events.findIndex((event) => event.kind === 'submitted');
    const warned = (latestSend < 0 ? claim.events : claim.events.slice(0, latestSend))
      .filter((event) => event.kind === 'clearinghouse' && event.message_status === 'W' && event.message);
    const seen = new Set<string>();
    const issues = warned.flatMap((event) => {
      if (seen.has(event.message)) return [];
      seen.add(event.message);
      return [{ message: event.message, codes: asStrings(event.codes), section: sectionOf(event.message) }];
    });
    return issues.length ? { kind: 'ch_warnings', issues, at: warned[0]?.occurred_at ?? null, source: warned[0]?.source ?? '' } : null;
  }

  if (claim.status === 'ch_rejected' || claim.status === 'rejected') {
    const clearinghouse = claim.status === 'ch_rejected';
    const latestSend = claim.events.findIndex((event) => event.kind === 'submitted');
    const sinceSend = latestSend < 0 ? claim.events : claim.events.slice(0, latestSend);
    const said = sinceSend.filter((event) => event.message && (clearinghouse
      ? event.kind === 'clearinghouse' && (event.status === 'ch_rejected' || event.message.startsWith(UPLOAD_REJECTED))
      : event.kind === 'payer' && event.status === 'rejected'));
    // The upload's own check joins every message into one line; once the clearing house has answered message by message,
    // that line only repeats them, so it is left out (it stays on the activity timeline).
    const answered = said.some((event) => !event.message.startsWith(UPLOAD_REJECTED));
    const shown = answered ? said.filter((event) => !event.message.startsWith(UPLOAD_REJECTED)) : said;
    const seen = new Set<string>();
    const issues = shown.flatMap((event) => {
      const message = event.message.replace(UPLOAD_REJECTED, '');
      if (seen.has(message)) return [];
      seen.add(message);
      return [{ message, codes: asStrings(event.codes), section: sectionOf(message) }];
    });
    return { kind: claim.status, issues, at: shown[0]?.occurred_at ?? null, source: shown[0]?.source ?? '' };
  }

  const denied = claim.status === 'denied';
  if (!denied && !(PAID.includes(claim.status) && claim.payer_denials.length)) return null;
  const era = claim.events.find((event) => event.kind === 'era');
  const issues: ClaimIssue[] = claim.payer_denials.map((denial) => ({
    message: `${denial.line_number ? `Line ${denial.line_number} · ${denial.procedure_code} — ` : ''}`
      + `${CARC[denial.code]?.label ?? "See the payer's EOB"} (${money(denial.amount, { symbol: true })})`,
    codes: [`${denial.group}-${denial.code}`],
    section: CARC_SECTION[denial.code] ?? (denial.line_number ? 'claim-cpt' : null),
  }));
  if (!issues.length && era) issues.push({ message: era.message, codes: asStrings(era.codes), section: null });
  return { kind: denied ? 'denied' : 'partially_denied', issues, at: era?.occurred_at ?? null, source: era?.source ?? '' };
}

/** The sections the current issues point at, to outline them on the page. */
export const issueSections = (claim: Pick<ClaimDetail, 'status' | 'events' | 'payer_denials'>) =>
  new Set((claimIssues(claim)?.issues ?? []).flatMap((issue) => (issue.section ? [issue.section] : [])));
