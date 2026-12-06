import type { Application } from "@coven-js/foundation";
import type { JobClass } from "#queue";
import { addRegisteredJobs } from "#internal/queue";

// Registers job classes the worker can make again though they aren't in `app/Jobs`, as a Laravel package's provider would:
// a package's provider calls it in register() (MailServiceProvider, for the job a queued mail is).
export function registerJobs(app: Application, jobs: readonly JobClass[]) {
  addRegisteredJobs(app, jobs);
}
