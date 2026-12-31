import { Client, ReconnectionTimeMode } from '@stomp/stompjs';
import { getAccessToken } from '@/utils/token-storage';

// Live events of one auction, pushed by the admin backend. An event only tells that something changed.

/** STOMP endpoint of the admin backend (native WebSocket). */
const SOCKET_PATH = '/ws-auction';
const RECONNECT_MS = 2000;
const MAX_RECONNECT_MS = 30_000;

/** WebSocket URL of the endpoint; an empty API base URL means the origin of the page. */
export function auctionSocketUrl(apiBaseUrl: string | undefined, pageOrigin: string): string {
  const { origin } = new URL(apiBaseUrl || '/', pageOrigin);
  return `${origin.replace(/^http/, 'ws')}${SOCKET_PATH}`;
}

/**
 * Subscribes to the events of one auction and reconnects on its own, slower after each failure.
 * Returns the function that closes the connection.
 */
export function connectLiveAuction(
  auctnNo: string,
  { onEvent, onConnected }: { onEvent: () => void; onConnected: (connected: boolean) => void },
): () => void {
  const client = new Client({
    brokerURL: auctionSocketUrl(
      import.meta.env.VITE_API_BASE_URL as string | undefined,
      window.location.origin,
    ),
    reconnectDelay: RECONNECT_MS,
    maxReconnectDelay: MAX_RECONNECT_MS,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    // Read on every connection, so a refreshed access token is used
    beforeConnect: () => {
      client.connectHeaders = { Authorization: `Bearer ${getAccessToken() ?? ''}` };
    },
    onConnect: () => {
      client.subscribe(`/topic/auctions/${auctnNo}`, onEvent);
      onConnected(true);
    },
    onWebSocketClose: () => onConnected(false),
  });
  client.activate();
  return () => void client.deactivate();
}

/**
 * Runs `task` one at a time, at most once per `gapMs`: calls made meanwhile become one more run, so the last
 * change is always read and a burst of bids does not become a burst of requests.
 */
export function createRefresher(task: () => Promise<unknown>, gapMs: number) {
  let busy = false;
  let again = false;
  let stopped = false;

  const run = async () => {
    if (stopped) return;
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    again = false;
    await Promise.allSettled([task(), new Promise((resolve) => setTimeout(resolve, gapMs))]);
    busy = false;
    if (again) void run();
  };

  return {
    refresh: () => void run(),
    stop: () => {
      stopped = true;
    },
  };
}
