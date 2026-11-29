import type Job from "#queue/Job";
import type { PushedJob, QueueDriver, ReservedJob } from "#queue";

// Runs a job as it's pushed (the "sync" driver, H28), as Laravel's: nothing waits, nothing's kept, and a job that throws
// has its failed() called and the error thrown to whoever pushed it. For development, and for tests that want the work done.
export default class SyncQueue implements QueueDriver {
  async push({ job }: PushedJob): Promise<void> {
    if(!job)
      throw new Error("The sync connection runs jobs as they're pushed, so a payload can't be pushed to it again: retry it on a connection with a worker.");

    await run(job);
  }

  async pop(): Promise<ReservedJob | null> {
    return null;
  }

  async size(): Promise<number> {
    return 0;
  }
}

async function run(job: Job): Promise<void> {
  try {
    await job.handle();
  } catch(error) {
    await job.failed?.(error instanceof Error ? error : new Error(String(error)));

    throw error;
  }
}
