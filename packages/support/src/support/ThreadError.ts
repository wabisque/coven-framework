// Why a task run on a thread (H45) didn't answer: `timeout` (it ran past its time and was stopped), `memory` (it used more than it was
// allowed and was stopped), `failed` (the task threw — the message and stack are its own, the name its error's) or `exited` (the worker
// ended without answering).
export default class ThreadError extends Error {
  readonly reason: "timeout" | "memory" | "failed" | "exited";

  constructor(reason: ThreadError["reason"], message: string, options?: { name?: string; stack?: string | null }) {
    super(message);

    this.name = options?.name && reason == "failed" ? options.name : "ThreadError";
    this.reason = reason;

    if(options?.stack)
      this.stack = options.stack;
  }
}
