import type { ConversationInfoCard } from '../types';

/** Chat audience tabs. */
export type ChatTab = 'all' | 'patients' | 'clinicians' | 'groups';

export type ChatMessageStatus = 'SENDING' | 'FAILED' | 'SENT' | 'DELIVERED' | 'READ';

/** A single chat message (supports group sender role + read receipts). */
export interface ChatMessageItem {
  id: string;
  author: string;
  /** Sender role tag shown in group chats (e.g. "Patient", "Nurse"). */
  role?: string;
  text: string;
  /** Formatted clock time shown in the bubble, e.g. "3:49 PM". */
  time: string;
  /**
   * ISO 8601 instant the message was sent. Drives the day separators — `time`
   * alone cannot, since it carries no date. Absent on fixture data.
   */
  sentAt?: string;
  /** True for the provider's own (right-aligned, blue) messages. */
  outgoing: boolean;
  /** Read-receipt count shown in group chats (the eye). */
  readCount?: number;
  /**
   * The tick on the sender's own bubble. SENT / DELIVERED / READ come from the
   * server (a group needs every member); SENDING / FAILED are a local send
   * that has not reached it yet.
   */
  status?: ChatMessageStatus;
  /** The sender flagged it — bell next to the time. */
  isUrgent?: boolean;
  /** Avatar name used for group message senders. */
  avatarName?: string;
  /** The sender's profile photo; empty when none. */
  avatarUrl?: string;
}

/** A conversation in the Chat page (patient, clinician or group). */
export interface ChatConversation {
  id: string;
  /** Which tab the row belongs to — derived from the row itself, so the All tab can mix them. */
  tab: Exclude<ChatTab, 'all'>;
  name: string;
  /** The other side's profile photo. 1:1 only; empty when none. */
  avatarUrl?: string;
  /** Chip after the name: the directory's role for a clinician; absent for patients. */
  role?: string;
  timestamp: string;
  preview: string;
  unread?: number;
  /** An unread urgent message from someone else — the bell on the row. */
  hasUrgent?: boolean;
  /** User uuid of the other side — what the recipients directory keys on. */
  personUuid?: string;
  /** Patient uuid, for the chart route (`/patients/:uuid`). Patients only. */
  patientUuid?: string;
  /** Patient/clinician identity for the conversation header. */
  mrn?: string;
  dob?: string;
  phone?: string;
  email?: string;
  /** Patient-only appointment cards above the thread. */
  infoCards: ConversationInfoCard[];
  /** Group-only: member count + names/photos (for the header avatars). */
  memberCount?: number;
  members?: { name: string; avatarUrl: string }[];
  messages: ChatMessageItem[];
}
