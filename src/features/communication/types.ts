/** Which audience the Messages page is filtered to. */
export type CommunicationAudience = 'patients' | 'clinicians';

/** An appointment/procedure summary card shown above a patient conversation. */
export interface ConversationInfoCard {
  id: string;
  title: string;
  subtitle: string;
  detail: string;
  accent: 'blue' | 'purple';
}

/** A single message in a conversation thread. */
export interface ChatMessage {
  id: string;
  author: string;
  text: string;
  time: string;
  createdAt?: string;
  /** True for the provider's own (right-aligned, blue) messages. */
  outgoing: boolean;
  status?: 'QUEUED' | 'SENDING' | 'SENT' | 'DELIVERED' | 'FAILED' | 'RECEIVED';
  errorMessage?: string | null;
}

/** A conversation thread with a patient or clinician. */
export interface MessageThread {
  id: string;
  audience: CommunicationAudience;
  name: string;
  /** Optional coloured tag on the list row (e.g. "Disease"). */
  tag?: string;
  preview: string;
  timestamp: string;
  /** Patient-only identity fields shown in the conversation header. */
  mrn?: string;
  dob?: string;
  age?: string;
  gender?: string;
  phone: string;
  email: string;
  /** Patient-only appointment cards above the thread. */
  infoCards: ConversationInfoCard[];
  messages: ChatMessage[];
}

/** A selectable recipient in the Compose Message dialog. */
export interface ComposeRecipient {
  id: string;
  name: string;
}
