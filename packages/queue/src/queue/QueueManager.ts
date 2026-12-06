import type { Application } from "@coven-js/foundation";
import { DatabaseManager } from "@coven-js/database";
import type { FailedJobStore, QueueConfig, QueueDriver } from "#queue";
import ArrayFailedJobs from "#queue/ArrayFailedJobs";
import ArrayQueue from "#queue/ArrayQueue";
import DatabaseFailedJobs from "#queue/DatabaseFailedJobs";
import DatabaseQueue from "#queue/DatabaseQueue";
import type Job from "#queue/Job";
import SyncQueue from "#queue/SyncQueue";
import { controlOf, now, serialise } from "#internal/queue";

// An app's queues (H28), as Laravel's QueueManager: each connection made when it's first asked for, from the
// configuration, and where jobs that fail for good are kept. push() serialises a job and gives it to its connection.
export default class QueueManager {
  readonly config: QueueConfig;
  protected readonly app: Application;
  private readonly drivers = new Map<string, QueueDriver>();
  private failedStore: FailedJobStore | null = null;

  constructor(app: Application, config: QueueConfig) {
    this.app = app;
    this.config = config;
  }

  // The connection by that name, or the default one.
  connection(name: string = this.config.default): QueueDriver {
    const made = this.drivers.get(name);

    if(made)
      return made;

    const settings = this.config.connections[name];

    if(!settings)
      throw new Error(`There's no queue connection named ${name}: the configuration has ${Object.keys(this.config.connections).join(", ")}.`);

    const driver = settings.driver == "sync"
      ? new SyncQueue()
      : settings.driver == "array"
        ? new ArrayQueue()
        : new DatabaseQueue(this.app.make(DatabaseManager).connection(settings.connection ?? undefined), settings.table, settings.retryAfter);

    this.drivers.set(name, driver);

    return driver;
  }

  // The queue a job goes to unless it says: its connection's.
  queueOf(connection: string): string {
    const settings = this.config.connections[connection];

    return settings?.driver == "database" ? settings.queue : "default";
  }

  // Serialises a job, and gives it to the connection it names, or the default one, on the queue it names, or that connection's,
  // to run once the seconds it's been told to wait have gone by.
  async push(job: Job): Promise<void> {
    const control = controlOf(job);
    const connection = control.connection ?? this.config.default;
    const queue = control.queue ?? this.queueOf(connection);

    await this.connection(connection).push({ job, payload: serialise(job), queue, availableAt: now() + Math.max(0, Math.ceil(control.delay)) });
  }

  // Where jobs that failed for good are kept.
  failed(): FailedJobStore {
    if(this.failedStore)
      return this.failedStore;

    const settings = this.config.failed;

    this.failedStore = settings.driver == "database"
      ? new DatabaseFailedJobs(this.app.make(DatabaseManager).connection(settings.connection ?? undefined), settings.table)
      : new ArrayFailedJobs();

    return this.failedStore;
  }
}
