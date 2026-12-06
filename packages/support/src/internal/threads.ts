import { availableParallelism } from "node:os";

// How many workers run at once unless `Threads.limit()` says: one fewer than the cores, at least one and at most four — the event
// loop that answers requests keeps a core of its own.
export function defaultLimit(): number {
  return Math.max(1, Math.min(4, availableParallelism() - 1));
}

// The wait for a place among those running: first in, first served. `take()` gives the place when there is one, and the place's
// `release()` hands it to whoever has waited longest.
export class Places {
  limit: number;
  private running = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(limit: number) {
    this.limit = limit;
  }

  async take(): Promise<() => void> {
    if(this.running >= this.limit)
      await new Promise<void>((resume) => this.waiting.push(resume));
    else
      this.running++;

    let released = false;

    return () => {
      if(released)
        return;

      released = true;

      const next = this.waiting.shift();

      if(next)
        next();
      else
        this.running--;
    };
  }
}
