import { parentPort, workerData } from "node:worker_threads";

// What runs inside a worker (H45): the task module's default export, called with the input, its answer — or what went wrong, as plain
// data an error can't be cloned as — posted back. It's the file `Threads` starts each worker from, which no one imports.
const { file, input } = workerData as { file: string; input: unknown };

try {
  const task = (await import(file) as { default?: unknown }).default;

  if(typeof task != "function")
    throw new TypeError(`${file} must export a function as its default: the task to run.`);

  parentPort?.postMessage({ ok: true, value: await task(input) });
} catch(error) {
  const failure = error instanceof Error ? error : new Error(String(error));

  parentPort?.postMessage({ ok: false, name: failure.name, message: failure.message, stack: failure.stack ?? null });
}
