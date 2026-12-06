import { Worker } from "node:worker_threads";
import { fileURLToPath, pathToFileURL } from "node:url";
import ThreadError from "#support/ThreadError";
import { defaultLimit, Places } from "#internal/threads";

const places = new Places(defaultLimit());
const entry = new URL("../internal/thread.js", import.meta.url);

// Work that takes seconds — a PDF of thousands of rows, a large workbook, a hash of a big file — run off the thread that answers requests (H45), so
// the others in the queue are answered meanwhile. The task is a module whose default export is a function of the input; each run starts a worker of
// its own, which ends with it, so nothing one run does leaks into another and a runaway is stopped.
//
//   // app/Exports/tasks/pdf.ts
//   export default function(input: { sheet: Sheet }): Uint8Array { … }
//
//   const bytes = await Threads.run<{ sheet: Sheet }, Uint8Array>(new URL("../Exports/tasks/pdf.ts", import.meta.url), { sheet });
//
// The input and the answer are copied between threads (structured clone): plain data, arrays, Maps, dates, bytes — not functions, models or an
// open connection. The worker has no app: it can import what it needs, but nothing is booted there, so `config()` and the database are
// the caller's to bring as input. At most `Threads.limit()` run at once; the rest wait their turn (the wait doesn't count against the timeout).
export default class Threads {
  // How many run at once.
  static limit(): number;
  static limit(count: number): void;
  static limit(count?: number): number | void {
    if(count === undefined)
      return places.limit;

    if(!Number.isInteger(count) || count < 1)
      throw new RangeError("Threads.limit() must be a whole number of workers, 1 or more.");

    places.limit = count;
  }

  // Runs the task on a thread and answers what it answered. `timeout` is the milliseconds it may run (60,000 unless said), `memory` the
  // megabytes its heap may grow to (1,024 unless said); one that passes either is stopped and the run fails with a ThreadError.
  static async run<Input, Output>(task: URL | string, input: Input, options: { readonly timeout?: number; readonly memory?: number } = {}): Promise<Output> {
    const { timeout = 60_000, memory = 1024 } = options;
    const file = task instanceof URL ? task.href : task.startsWith("file:") ? task : pathToFileURL(task).href;
    const release = await places.take();

    try {
      return await new Promise<Output>((resolve, reject) => {
        const worker = new Worker(fileURLToPath(entry), { workerData: { file, input }, resourceLimits: { maxOldGenerationSizeMb: memory } });
        let settled = false;
        const finish = (settle: () => void) => {
          if(settled)
            return;

          settled = true;
          clearTimeout(timer);
          settle();
          void worker.terminate();
        };
        const timer = setTimeout(() => finish(() => reject(new ThreadError("timeout", `The task ran longer than ${timeout / 1000} seconds and was stopped.`))), timeout);

        worker.once("message", (message: { ok: true; value: Output } | { ok: false; name: string; message: string; stack: string | null }) => {
          finish(() => message.ok ? resolve(message.value) : reject(new ThreadError("failed", message.message, { name: message.name, stack: message.stack })));
        });
        worker.once("error", (error: Error & { code?: string }) => {
          finish(() => reject(error.code == "ERR_WORKER_OUT_OF_MEMORY"
            ? new ThreadError("memory", `The task used more than the ${memory} MB it's allowed and was stopped.`)
            : new ThreadError("failed", error.message, { name: error.name, stack: error.stack ?? null })));
        });
        worker.once("exit", (code) => {
          finish(() => reject(new ThreadError("exited", `The worker ended (code ${code}) without an answer.`)));
        });
      });
    } finally {
      release();
    }
  }
}
