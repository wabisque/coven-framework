import type { Broadcaster } from "#broadcasting";

// Broadcasts nothing (the "null" connection, H38): what an app has until it says where to broadcast.
export default class NullBroadcaster implements Broadcaster {
  async broadcast(): Promise<void> {}
}
