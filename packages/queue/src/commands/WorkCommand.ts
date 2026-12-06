import { Command } from "@coven-js/console";
import Worker from "#queue/Worker";

// `queue:work` (H28), as Laravel's: runs jobs from a connection's queues until it's told to stop. SIGINT and SIGTERM stop it
// after the job it's on, so a deploy or a supervisor's restart never cuts a job short; so does `queue:restart`, from anywhere the cache
// reaches, and a supervisor starts it again.
export default class WorkCommand extends Command.signature(`queue:work
  {connection? : The connection to take jobs from, the default one unless named}
  {--queue= : The queues to take from, the first first, separated by commas}
  {--once : Run the next job, if there is one, and stop}
  {--stop-when-empty : Stop when there's nothing to run}
  {--sleep=3 : Seconds to wait when there's nothing to run}
  {--tries=1 : Times to try a job that doesn't say}
  {--max-jobs=0 : Stop after this many jobs; 0 is no limit}
  {--max-time=0 : Stop after this many seconds; 0 is no limit}`) {
  override readonly description = "Run jobs from the queue";

  async handle() {
    const worker = new Worker(this.app);
    const queue = this.option("queue");
    const stop = () => worker.stop();

    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);

    this.info("Working. Press Ctrl+C to stop after the job it's on.");

    try {
      const { processed, failed, restarted } = await worker.run({
        connection: this.argument("connection") ?? undefined,
        queues: typeof queue == "string" && queue ? queue.split(",").map((name) => name.trim()).filter(Boolean) : undefined,
        once: this.option("once"),
        stopWhenEmpty: this.option("stop-when-empty"),
        sleep: Number(this.option("sleep")),
        tries: Number(this.option("tries")),
        maxJobs: Number(this.option("max-jobs")),
        maxTime: Number(this.option("max-time")),
        output: (line) => this.line(line),
      });

      this.info(`Stopped after ${processed} ${processed == 1 ? "run" : "runs"} of jobs; ${failed} failed for good.${restarted ? " It stopped for a restart: started again, it has the code as it is now." : ""}`);
    } finally {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
    }

    return 0;
  }
}
