import type { Broadcasted, Broadcaster } from "#broadcasting";

// Keeps what's broadcast (the "array" connection, H38), for tests to read in `broadcasts`.
export default class ArrayBroadcaster implements Broadcaster {
  readonly broadcasts: Broadcasted[] = [];

  async broadcast(channels: readonly string[], event: string, data: unknown, socketId: string | null): Promise<void> {
    this.broadcasts.push({ channels, event, data, socketId });
  }
}
