import { Config } from "@coven-js/config";
import { registerCommands } from "@coven-js/console";
import { ServiceProvider } from "@coven-js/foundation";
import FailedCommand from "#commands/FailedCommand";
import FlushCommand from "#commands/FlushCommand";
import ForgetCommand from "#commands/ForgetCommand";
import MakeQueueTableCommand from "#commands/MakeQueueTableCommand";
import QueueRestartCommand from "#commands/QueueRestartCommand";
import RetryCommand from "#commands/RetryCommand";
import WorkCommand from "#commands/WorkCommand";
import QueueManager from "#queue/QueueManager";
import { queueConfigOf, setQueueApplication } from "#internal/queue";

// An app's queues (H28): the QueueManager, made once from `config("queue")` (jobs run as they're pushed, `sync`, unless
// it says otherwise); the Queue facade and Job.dispatch() pointed at the app; and `queue:work`, `queue:failed`,
// `queue:restart`, `queue:retry`, `queue:forget`, `queue:flush` and `make:queue-table`.
export default class QueueServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(QueueManager, () => new QueueManager(app, queueConfigOf(app.make(Config).get("queue"))));
    setQueueApplication(app);
    registerCommands(app, [WorkCommand, QueueRestartCommand, FailedCommand, RetryCommand, ForgetCommand, FlushCommand, MakeQueueTableCommand]);
  }
}
