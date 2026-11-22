import type { SessionHandler } from "#session";

// Sessions kept in memory (the "array" driver), as Laravel's ArraySessionHandler: for tests, and for an app
// run as one process that may lose its sessions when it stops.
export default class ArraySessionHandler implements SessionHandler {
  private readonly sessions = new Map<string, { payload: string; lastActivity: number }>();
  private readonly lifetime: number;

  // `lifetime`: the minutes a session lasts unused.
  constructor(lifetime: number) {
    this.lifetime = lifetime;
  }

  async read(id: string): Promise<string | null> {
    const session = this.sessions.get(id);

    return session && session.lastActivity > now() - this.lifetime * 60 ? session.payload : null;
  }

  async write(id: string, payload: string): Promise<void> {
    this.sessions.set(id, { payload, lastActivity: now() });
  }

  async destroy(id: string): Promise<void> {
    this.sessions.delete(id);
  }

  async gc(lifetime: number): Promise<void> {
    for(const [id, session] of this.sessions)
      if(session.lastActivity <= now() - lifetime)
        this.sessions.delete(id);
  }
}

function now() {
  return Math.floor(Date.now() / 1000);
}
