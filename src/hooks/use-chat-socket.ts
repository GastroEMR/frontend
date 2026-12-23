import { useCallback, useEffect, useRef, useState } from 'react';
import { getAccessToken } from '../api/auth-tokens';

/**
 * Live chat over WebSocket.
 *
 * Two sockets, because they answer different questions:
 *   - `ws/chat/<uuid>/`   — what is happening in the thread I have open
 *   - `ws/notifications/` — has anything happened anywhere (the unread badge on
 *                           the list, which the thread socket cannot reach)
 *
 * Locally `VITE_API_BASE_URL` is empty, so the socket is same-origin and Vite
 * proxies `/ws` to Django — the `dakota_access` cookie (see
 * `api/auth-tokens.ts`) rides along. Deployed, the app (Firebase Hosting, which
 * cannot proxy sockets) and the API are different hosts, so the socket goes to
 * the API host and, since the WebSocket API cannot set headers and the cookie
 * belongs to the app's host, carries the token as `?token=`.
 *
 * Realtime is an enhancement, not the source of truth — REST still opens threads
 * and sends messages. If the socket never connects, chat degrades to what it did
 * before rather than breaking.
 */

/** Not a participant (or a patient). Retrying can only fail the same way. */
const FATAL_CLOSE_CODES = new Set([4404]);
/**
 * The access token was expired at connect. The REST client refreshes it
 * transparently on its next 401 (the list polls every 60 s), so this is
 * retried at the slowest cadence rather than treated as fatal.
 */
const UNAUTHENTICATED_CLOSE = 4401;

const HEARTBEAT_MS = 30_000;
const BASE_RETRY_MS = 1_000;
const MAX_RETRY_MS = 30_000;

/** Same shape as the REST `ChatMessage` — the server hydrates it per socket. */
export interface ChatSocketMessage {
  id: string;
  conversation_id: string;
  body: string;
  is_urgent: boolean;
  sender_participant_id: string | null;
  sender_name: string;
  sender_role: string | null;
  sender_person_type: string | null;
  author: string;
  is_mine: boolean;
  read_count: number;
  delivered_count: number;
  status: 'SENT' | 'DELIVERED' | 'READ';
  created_at: string;
  updated_at: string;
}

export interface ChatSocketHandlers {
  onMessage?: (message: ChatSocketMessage) => void;
  onRead?: (event: { conversation_id: string; participant_id: string; read_at: string }) => void;
  /** A recipient's app received messages in this thread — the sender's tick moves to Delivered. */
  onDelivered?: (event: { conversation_id: string }) => void;
  onConversationUpdated?: (event: {
    conversation_id: string;
    unread_count?: number;
    last_message_preview?: string | null;
    last_message_at?: string | null;
  }) => void;
  /**
   * Fired after a dropped connection is re-established. The caller MUST refetch
   * here: anything sent while the socket was down was never delivered, and that
   * gap is invisible in local testing where the connection does not drop.
   */
  onReconnect?: () => void;
  onFatal?: (code: number) => void;
  /** A task was sent to me / commented on (`tasks/transitions.py`). */
  onTaskEvent?: (event: TaskSocketEvent) => void;
  /** A new fax or email referral was stored (`referrals/shared.py`): refetch the inbox. */
  onReferralReceived?: (event: { channel: 'fax' | 'email' }) => void;
  /** A bell row was written for me (`notifications.services.notify`, cron included): refetch the bell. */
  onNotificationCreated?: (event: { kind: string }) => void;
}

export interface TaskSocketEvent {
  type: 'task.assigned' | 'task.commented' | 'task.updated';
  task: { uuid: string; reference: string; subject: string };
  actor: { uuid: string; full_name: string } | null;
}

function socketUrl(path: string) {
  const apiBase = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (!apiBase) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}${path}`;
  }
  const url = new URL(path, apiBase);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  // Read per connect, so a reconnect after a token refresh sends the new one.
  const token = getAccessToken();
  if (token) url.searchParams.set('token', token);
  return url.toString();
}

/**
 * Open one auto-reconnecting socket. Returns a sender for outbound frames.
 *
 * `url` of null means "stay closed" — used when no conversation is selected.
 */
function useSocket(url: string | null, handlers: ChatSocketHandlers, onEvent: (data: unknown) => void) {
  const socketRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(0);
  const timersRef = useRef<{ retry?: number; heartbeat?: number }>({});
  // Kept in a ref so reconnecting never re-runs the effect and tears the socket
  // down mid-flight; handlers change identity on every render. Written in an
  // effect rather than the render body — a ref mutated during render can be
  // discarded by a re-render React throws away.
  const handlersRef = useRef({ handlers, onEvent });
  useEffect(() => {
    handlersRef.current = { handlers, onEvent };
  });

  const [connected, setConnected] = useState(false);

  const send = useCallback((payload: Record<string, unknown>) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
  }, []);

  useEffect(() => {
    // Dummy data has no server to hold a socket open to.
    if (!url || import.meta.env.VITE_USE_DUMMY_DATA === 'true') return undefined;

    let disposed = false;
    // Distinguishes "first connect" from "reconnect", so the caller only
    // refetches when there is actually a gap to fill.
    let hasConnected = false;

    const clearTimers = () => {
      window.clearTimeout(timersRef.current.retry);
      window.clearInterval(timersRef.current.heartbeat);
    };

    const connect = () => {
      if (disposed) return;
      const socket = new WebSocket(socketUrl(url));
      socketRef.current = socket;

      socket.onopen = () => {
        if (disposed) return;
        setConnected(true);
        retryRef.current = 0;
        timersRef.current.heartbeat = window.setInterval(
          () => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify({ type: 'ping' })),
          HEARTBEAT_MS,
        );
        if (hasConnected) handlersRef.current.handlers.onReconnect?.();
        hasConnected = true;
      };

      socket.onmessage = (event) => {
        try {
          handlersRef.current.onEvent(JSON.parse(event.data as string));
        } catch {
          // A frame we cannot parse is not worth tearing the socket down for.
        }
      };

      socket.onclose = (event) => {
        setConnected(false);
        clearTimers();
        if (disposed) return;

        if (FATAL_CLOSE_CODES.has(event.code)) {
          handlersRef.current.handlers.onFatal?.(event.code);
          return;
        }

        // Exponential backoff with jitter. Without the jitter every client
        // reconnects on the same tick after a backend restart and stampedes it.
        const backoff =
          event.code === UNAUTHENTICATED_CLOSE
            ? MAX_RETRY_MS
            : Math.min(BASE_RETRY_MS * 2 ** retryRef.current, MAX_RETRY_MS);
        retryRef.current += 1;
        timersRef.current.retry = window.setTimeout(connect, backoff * (0.5 + Math.random() / 2));
      };
    };

    connect();

    return () => {
      disposed = true;
      clearTimers();
      const socket = socketRef.current;
      socketRef.current = null;
      if (socket) {
        // Closing while the handshake is still in flight aborts it, which the
        // dev proxy reports as `write EPIPE` — it tries to hand back an upgrade
        // response nobody is listening for. React StrictMode mounts twice, so
        // this is the common case in development, not an edge case.
        // 1000 = normal closure, so the server does not treat it as a drop.
        if (socket.readyState === WebSocket.CONNECTING) {
          socket.addEventListener('open', () => socket.close(1000), { once: true });
        } else if (socket.readyState === WebSocket.OPEN) {
          socket.close(1000);
        }
      }
      setConnected(false);
    };
  }, [url]);

  return { connected, send };
}

/**
 * Live updates for the chat screen.
 *
 * @param conversationUuid the open thread, or null when nothing is selected
 */
export function useChatSocket(conversationUuid: string | null, handlers: ChatSocketHandlers) {
  const handleThreadEvent = useCallback(
    (data: unknown) => {
      const event = data as { type?: string } & Record<string, never>;
      switch (event.type) {
        case 'message.new':
          handlers.onMessage?.((event as never as { message: ChatSocketMessage }).message);
          break;
        case 'message.read':
          handlers.onRead?.(event as never);
          break;
        case 'message.delivered':
          handlers.onDelivered?.(event as never);
          break;
        default:
          break;
      }
    },
    [handlers],
  );

  const handleNotificationEvent = useCallback(
    (data: unknown) => {
      const event = data as { type?: string };
      if (event.type === 'conversation.updated') handlers.onConversationUpdated?.(event as never);
      if (event.type === 'task.assigned' || event.type === 'task.commented' || event.type === 'task.updated') handlers.onTaskEvent?.(event as never);
      if (event.type === 'referral.received') handlers.onReferralReceived?.(event as never);
      if (event.type === 'notification.created') handlers.onNotificationCreated?.(event as never);
    },
    [handlers],
  );

  const thread = useSocket(
    conversationUuid ? `/ws/chat/${conversationUuid}/` : null,
    handlers,
    handleThreadEvent,
  );
  const notifications = useSocket('/ws/notifications/', handlers, handleNotificationEvent);

  const markRead = useCallback(
    (lastReadMessageId?: string) =>
      thread.send({ type: 'message.read', last_read_message_id: lastReadMessageId ?? null }),
    [thread],
  );

  return {
    connected: thread.connected,
    notificationsConnected: notifications.connected,
    markRead,
  };
}
