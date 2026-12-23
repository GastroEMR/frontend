/** Shapes for the Referrals screen. Live rows come from the SDK; these are the screen's own. */

export type ReferralDirection = 'in' | 'out';
export type ReferralChannel = 'fax' | 'email';
export type ReferralPriority = 'Primary' | 'Secondary' | '';
export type RoiState = 'none' | 'pending' | 'signed' | 'expired';

/** Badge tint families used by status/priority pills. */
export type BadgeTone = 'info' | 'warning' | 'success' | 'critical' | 'neutral';

/** One faxed page or email attachment, as plain text (no PDF engine). */
export interface ReferralDoc {
  title: string;
  /** e.g. "Labs · 1p · 85 KB" — derived from the text when absent. */
  meta?: string;
  text: string;
}

export interface ReferralPatient {
  name: string;
  mrn?: string;
  dob: string;
  phone: string;
  email?: string;
}

/** A practice/provider on the other end of the referral. */
export interface ReferralContact {
  provider: string;
  facility: string;
  specialty?: string;
  phone?: string;
  fax?: string;
  email?: string;
}

/** An email letter is paragraphs interleaved with bullet lists. */
export type LetterBlock = string | { list: string[] };

export interface Referral {
  id: string;
  channel: ReferralChannel;
  unread: boolean;
  stat: boolean;
  priority?: ReferralPriority;
  status: string;
  receivedAt?: string;
  createdAt?: string;
  sentAt?: string;
  patient: ReferralPatient;
  from?: ReferralContact;
  /** Incoming: internal routing target (string). Outgoing: external contact. */
  referredTo: string | ReferralContact;
  summary?: string;
  source: string;
  reason: string;
  diagnosis?: string;
  notes?: string;
  rejection?: string;
  roi?: RoiState;
  referringProvider?: string;
  subject?: string;
  letter?: LetterBlock[];
  pages?: ReferralDoc[];
  attachments?: ReferralDoc[];
}

/* --- Process-document flow --- */

/** One field the OCR read off the document, with how sure it was. */
export interface OcrField {
  value: string;
  confidence: number;
}

/** What the OCR pass returns for a referral. Keyed by referral id. */
export interface OcrExtract {
  fields: Partial<Record<string, OcrField>>;
  /** Whether the extracted patient matched the directory. */
  match: 'exact' | 'none';
  /** Document-type ids the classifier detected in the pages. */
  documents: string[];
}

/** A patient-directory row, as the duplicate check sees it. */
export interface DirectoryPatient {
  /** The chart's uuid — live directory rows only; the mock rows have none. */
  uuid?: string;
  mrn: string;
  name: string;
  dob: string;
  phone: string;
}

export interface DocumentType {
  id: string;
  label: string;
}
