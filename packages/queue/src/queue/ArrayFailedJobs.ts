import type { FailedJob, FailedJobStore } from "#queue";

// Failed jobs kept in memory (the "array" driver, H28), for tests.
export default class ArrayFailedJobs implements FailedJobStore {
  readonly jobs: FailedJob[] = [];
  private next = 1;

  async log(failed: Omit<FailedJob, "id">): Promise<void> {
    this.jobs.push({ id: this.next++, ...failed });
  }

  async all(): Promise<FailedJob[]> {
    return [...this.jobs];
  }

  async find(id: string): Promise<FailedJob | null> {
    return this.jobs.find((job) => String(job.id) == id || job.uuid == id) ?? null;
  }

  async forget(id: string): Promise<boolean> {
    const index = this.jobs.findIndex((job) => String(job.id) == id || job.uuid == id);

    if(index < 0)
      return false;

    this.jobs.splice(index, 1);

    return true;
  }

  async flush(): Promise<number> {
    return this.jobs.splice(0).length;
  }
}
