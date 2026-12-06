import type { Broadcaster } from "#broadcasting";
import { publishSignature } from "#internal/broadcasting";

// Publishes to the WebSocket server (the "websockets" connection, H38): a POST to its `/apps/events`, signed with the secret, with the time so a
// copy can't be replayed later. It waits for the answer, and a refusal or a server that isn't there is an error, which a queued broadcast (BroadcastEvent) tries again.
export default class WebSocketBroadcaster implements Broadcaster {
  private readonly url: string;
  private readonly secret: string;

  constructor(url: string, secret: string) {
    this.url = url.replace(/\/$/, "");
    this.secret = secret;
  }

  async broadcast(channels: readonly string[], event: string, data: unknown, socketId: string | null): Promise<void> {
    const body = JSON.stringify({ name: event, channels, data, ...socketId ? { socket_id: socketId } : {} });
    const timestamp = String(Math.floor(Date.now() / 1000));
    let response: Response;

    try {
      response = await fetch(`${this.url}/apps/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Coven-Timestamp": timestamp, "X-Coven-Signature": publishSignature(this.secret, timestamp, body) },
        body,
        signal: AbortSignal.timeout(5000),
      });
    } catch(error) {
      throw new Error(`The WebSocket server at ${this.url} couldn't be reached: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }

    if(!response.ok)
      throw new Error(`The WebSocket server at ${this.url} answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }
}
