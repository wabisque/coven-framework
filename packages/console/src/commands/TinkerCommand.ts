import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { start } from "node:repl";
import { Writable as NodeWritable } from "node:stream";
import Command from "#console/Command";
import CommandError from "#console/CommandError";
import { commandState } from "#internal/console";
import { evaluate, gateLines, keepAlive, show, tinkerScope } from "#internal/tinker";

// `tinker` (H78), as Laravel's: a prompt in the app, for a quick try. The app's booted as `node coven` boots it, and in reach are `app`,
// the facades and helpers `@coven-js/coven` has (`DB`, `Hash`, `Cache`, `Config`, …) and every model in `app/Models` by its name, with
// `await` at the top level:
//
//   coven> await Student.where("grade", ">", 70).count()
//
// --execute="…" runs one expression, prints its value and ends, and reads nothing: `--execute="await Student.count()"`. A request's
// facades (`Auth`, `Token.create()`) answer for a request, and there is none at a prompt. Not in production without --force.
export default class TinkerCommand extends Command.signature(`tinker
  {--execute= : Run this expression, print its value and end}
  {--force : Open it in production}`) {
  override readonly description = "Open a prompt in the app, with its models and facades";

  async handle() {
    if(this.app.environment("production") && !this.option("force"))
      throw new CommandError("The app is running in production; run the command again with --force to go ahead.");

    const { scope, models, shadowed, notes } = await tinkerScope(this.app);
    const state = commandState(this);
    const code = this.option("execute");

    if(typeof code == "string") {
      const value = await evaluate(code, scope);

      if(value !== undefined)
        this.line(show(value, state.ansi));

      return 0;
    }

    for(const note of notes)
      this.warn(note);

    this.line(`Coven tinker. ${models.length ? `Models: ${models.join(", ")}.` : "No models in app/Models."} The facades, \`app\`, and \`await\` are in reach; .exit leaves.`);

    if(shadowed.length)
      this.line(`Coven's ${shadowed.join(", ")} are the ones in reach, in place of Node's own.`);

    const terminal = Boolean(state.stdout.isTTY) && Boolean((state.stdin as { isTTY?: boolean }).isTTY);
    const output = state.stdout === process.stdout ? process.stdout : new NodeWritable({
      write(chunk: Buffer | string, _encoding, done) {
        state.stdout.write(chunk.toString());
        done();
      },
    });
    const stdin = state.stdin;
    const gate = Boolean((stdin as { isTTY?: boolean }).isTTY) ? null : gateLines(stdin);
    const restore = keepAlive((error) => this.line(`Uncaught ${error instanceof Error ? error.message : String(error)}`));

    try {
      const server = start({ input: gate?.input ?? stdin, output, terminal, prompt: "coven> ", useGlobal: false, writer: (value: unknown) => show(value, state.ansi) });

      Object.assign(server.context, scope);

      if(gate) {
        const displayPrompt = server.displayPrompt.bind(server);

        server.displayPrompt = (preserveCursor?: boolean) => {
          displayPrompt(preserveCursor);
          gate.shown();
        };
      }

      if(terminal) {
        const path = join(this.app.basePath, "storage", "framework", "tinker_history");

        await mkdir(join(this.app.basePath, "storage", "framework"), { recursive: true }).catch(() => undefined);
        await new Promise<void>((done) => server.setupHistory(path, () => done()));
      }

      await new Promise<void>((done) => server.on("exit", () => done()));
    } finally {
      gate?.close();
      // A rejection nothing caught is told of a turn later than the line that made it: let it be told while the prompt's handlers are on.
      await new Promise((done) => setImmediate(done));
      restore();
    }

    return 0;
  }
}
