import { Job } from "@coven-js/queue";
import BroadcastManager from "#broadcasting/BroadcastManager";
import { broadcastApplication } from "#internal/broadcasting";

// What queuing a broadcast makes (H38), as Laravel's BroadcastEvent: a job that publishes an event to its channels when a worker runs it, so a request doesn't
// wait on the WebSocket server and one that's down for a moment costs nothing — it's tried again after 2 seconds, then 10, then 30. Found by the worker
// through BroadcastServiceProvider.
export default class BroadcastEvent extends Job {
  override tries = 4;
  override backoff = [2, 10, 30];
  override timeout = 20;
  readonly channels: readonly string[];
  readonly event: string;
  readonly data: unknown;
  readonly socketId: string | null;

  constructor(channels: readonly string[], event: string, data: unknown, socketId: string | null = null) {
    super();

    this.channels = channels;
    this.event = event;
    this.data = data;
    this.socketId = socketId;
  }

  async handle() {
    await broadcastApplication().make(BroadcastManager).broadcast(this.channels, this.event, this.data, this.socketId);
  }
}
