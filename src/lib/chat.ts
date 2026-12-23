/**
 * Client-generated send id. Stored server-side as the message's unique
 * `external_reference`, so a retried send returns the original message instead
 * of posting it twice. Shared by the practice Chat page and the portal's Messages.
 */
export function clientMessageId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? `chat:${crypto.randomUUID()}`
    : `chat:${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
