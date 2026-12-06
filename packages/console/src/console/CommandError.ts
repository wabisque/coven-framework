// An error a command throws to fail with a message of its own (H12): the kernel writes it as it is, with no
// stack, and ends with `exitCode` (1 unless said).
export default class CommandError extends Error {
  override name = "CommandError";
  readonly exitCode: number;

  constructor(message: string, options: { exitCode?: number } = {}) {
    super(message);
    this.exitCode = options.exitCode ?? 1;
  }
}
