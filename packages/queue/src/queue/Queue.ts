import type { QueueDriver } from "#queue";
import type Job from "#queue/Job";
import QueueFake from "#queue/QueueFake";
import QueueManager from "#queue/QueueManager";
import { queueApplication } from "#internal/queue";

// The Queue facade (H28), as Laravel's: the queues of the app that last registered QueueServiceProvider —
// `await Queue.push(new SendReminder(12))`, `Queue.later(60, job)`, `Queue.size("mail")` — `Queue.connection("database")`
// for one by name, and `Queue.fake()`, for a test.
export default class Queue {
  static push(job: Job): Promise<void> {
    return queueApplication().make(QueueManager).push(job);
  }

  // Pushes a job to be run after the seconds given.
  static later(seconds: number, job: Job): Promise<void> {
    return queueApplication().make(QueueManager).push(job.delay(seconds));
  }

  static connection(name?: string): QueueDriver {
    return queueApplication().make(QueueManager).connection(name);
  }

  // How many jobs wait on a queue (those taken included), on the default connection unless one's named.
  static size(queue?: string, connection?: string): Promise<number> {
    const manager = queueApplication().make(QueueManager);

    return manager.connection(connection).size(queue ?? manager.queueOf(connection ?? manager.config.default));
  }

  // Keeps what the app pushes from now on instead of queueing it, and gives what keeps it, to assert on.
  static fake(): QueueFake {
    const app = queueApplication();
    const fake = new QueueFake(app, app.make(QueueManager).config);

    app.instance(QueueManager, fake);

    return fake;
  }
}
