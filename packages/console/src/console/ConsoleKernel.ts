import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import type { Readable } from "node:stream";
import { pathToFileURL } from "node:url";
import type { Application } from "@coven-js/foundation";
import KeyGenerateCommand from "#commands/KeyGenerateCommand";
import MakeCommandCommand from "#commands/MakeCommandCommand";
import MakeControllerCommand from "#commands/MakeControllerCommand";
import MakeEventCommand from "#commands/MakeEventCommand";
import MakeJobCommand from "#commands/MakeJobCommand";
import MakeListenerCommand from "#commands/MakeListenerCommand";
import MakeMailCommand from "#commands/MakeMailCommand";
import MakeMiddlewareCommand from "#commands/MakeMiddlewareCommand";
import MakeNotificationCommand from "#commands/MakeNotificationCommand";
import MakePolicyCommand from "#commands/MakePolicyCommand";
import MakeProviderCommand from "#commands/MakeProviderCommand";
import MakeRequestCommand from "#commands/MakeRequestCommand";
import MakeResourceCommand from "#commands/MakeResourceCommand";
import MakeRuleCommand from "#commands/MakeRuleCommand";
import MakeTestCommand from "#commands/MakeTestCommand";
import TinkerCommand from "#commands/TinkerCommand";
import type { CommandClass, ConsoleKernelOptions, Writable } from "#console";
import Command from "#console/Command";
import CommandError from "#console/CommandError";
import type { CommandDefinition } from "#internal/console";
import { ansiFor, isCommandClass, parseInput, parseSignature, registeredCommands, setCommandState, styled } from "#internal/console";

// The console kernel (H12), as Laravel's: what an app's `coven.ts` hands the command line to —
//
//   process.exitCode = await new ConsoleKernel(createApp()).handle(process.argv.slice(2));
//
// It boots the app, finds the command — one its providers registered, one it was given, or one in
// `app/Console/Commands` — reads its arguments and options by its signature, runs it, and terminates the app,
// giving back the exit code. With no command, or `list`, it lists them; with `--help`, a command's help.
export default class ConsoleKernel {
  readonly app: Application;
  private readonly settings: ConsoleKernelOptions;
  private readonly stdout: Writable;
  private readonly stderr: Writable;
  private readonly stdin: Readable | undefined;
  private found: Map<string, { command: CommandClass; definition: CommandDefinition; description: string }> | null = null;

  constructor(app: Application, options: ConsoleKernelOptions = {}) {
    this.app = app;
    this.settings = options;
    this.stdout = options.stdout ?? process.stdout;
    this.stderr = options.stderr ?? process.stderr;
    this.stdin = options.stdin;
  }

  // Runs the command line's command, giving back its exit code: 0 for success, a CommandError's own, 1 for
  // any other error, which it writes.
  async handle(argv: readonly string[]): Promise<number> {
    try {
      return await this.run(argv);
    } catch(error) {
      this.report(error);

      return error instanceof CommandError ? error.exitCode : 1;
    } finally {
      await this.app.terminate();
    }
  }

  // Runs a command by name with these arguments, in the booted app, giving back its exit code; its errors are
  // thrown. Commands' call() comes here.
  async call(name: string, argv: readonly string[] = []): Promise<number> {
    const found = (await this.commands()).get(name);

    if(!found)
      throw new CommandError(this.unknown(name, [...(await this.commands()).keys()]));

    const command = this.app.has(found.command) ? this.app.make(found.command) : new found.command();
    const input = parseInput(found.definition, argv);
    const given = this.stdin;

    setCommandState(command, {
      app: this.app,
      arguments: input.arguments,
      options: input.options,
      stdout: this.stdout,
      stderr: this.stderr,
      // Only a command that reads it touches the process's own stdin: asking for it is what starts it flowing.
      get stdin() {
        return given ?? process.stdin;
      },
      ansi: ansiFor(this.stdout),
      call: (other, args) => this.call(other, args),
    });

    const code = await command.handle();

    return typeof code == "number" ? code : 0;
  }

  // The commands there are, by name: the kernel's own (`key:generate`, `make:controller`, …), the providers', those given, then those
  // found in the load folders, a later one of a name taking an earlier one's place.
  async commands() {
    if(this.found)
      return this.found;

    const classes = [
      KeyGenerateCommand,
      MakeCommandCommand,
      MakeControllerCommand,
      MakeEventCommand,
      MakeJobCommand,
      MakeListenerCommand,
      MakeMailCommand,
      MakeMiddlewareCommand,
      MakeNotificationCommand,
      MakePolicyCommand,
      MakeProviderCommand,
      MakeRequestCommand,
      MakeResourceCommand,
      MakeRuleCommand,
      MakeTestCommand,
      TinkerCommand,
      ...registeredCommands(this.app),
      ...this.settings.commands ?? [],
      ...await this.discover(),
    ];
    const found = new Map<string, { command: CommandClass; definition: CommandDefinition; description: string }>();

    for(const command of classes) {
      const made = new command();
      const definition = parseSignature(made.signature);

      found.set(definition.name, { command, definition, description: made.description });
    }

    this.found = found;

    return found;
  }

  private async run(argv: readonly string[]) {
    const [name, ...rest] = argv;

    await this.app.boot();

    if(name === undefined || name == "list" || name == "--help" || name == "-h") {
      await this.list();

      return 0;
    }

    const commands = await this.commands();
    const found = commands.get(name);

    if(!found)
      throw new CommandError(this.unknown(name, [...commands.keys()]));

    const ended = rest.indexOf("--");

    if((ended < 0 ? rest : rest.slice(0, ended)).some((token) => token == "--help" || token == "-h")) {
      this.help(found.definition, found.description);

      return 0;
    }

    return this.call(name, rest);
  }

  // The classes in the load folders' files, each file's default export that's a command.
  private async discover() {
    const found: CommandClass[] = [];

    for(const folder of this.settings.load ?? ["app/Console/Commands"]) {
      const directory = join(this.app.basePath, folder);
      const files = await readdir(directory, { recursive: true }).catch(() => []);

      for(const file of files.filter((name) => /\.(ts|mts|js|mjs)$/.test(name) && !/\.d\.m?ts$/.test(name)).sort()) {
        const module: unknown = await import(pathToFileURL(join(directory, file)).href);
        const exported = typeof module == "object" && module !== null && "default" in module ? module.default : undefined;

        if(isCommandClass(exported, Command))
          found.push(exported);
        else
          throw new Error(`${relative(this.app.basePath, join(directory, file))} is in a commands folder, but its default export isn't a command.`);
      }
    }

    return found;
  }

  private async list() {
    const ansi = ansiFor(this.stdout);
    // Those without a namespace first, as Laravel lists them, then each namespace's.
    const namespaced = (name: string) => name.includes(":") ? 1 : 0;
    const commands = [...(await this.commands()).values()]
      .sort((a, b) => namespaced(a.definition.name) - namespaced(b.definition.name) || a.definition.name.localeCompare(b.definition.name));
    const width = Math.max(4, ...commands.map((found) => found.definition.name.length)) + 2;
    const lines = [styled("Coven", "bold", ansi), "", styled("Usage:", "yellow", ansi), `  ${this.settings.name ?? "node coven.ts"} <command> [arguments] [options]`, "", styled("Available commands:", "yellow", ansi)];
    let group = "";

    lines.push(`  ${styled("list".padEnd(width), "green", ansi)}List the commands`);

    for(const found of commands) {
      const namespace = found.definition.name.includes(":") ? found.definition.name.split(":")[0] ?? "" : "";

      if(namespace && namespace != group) {
        group = namespace;
        lines.push(` ${styled(namespace, "yellow", ansi)}`);
      }

      lines.push(`  ${styled(found.definition.name.padEnd(width), "green", ansi)}${found.description}`);
    }

    this.stdout.write(`${lines.join("\n")}\n`);
  }

  private help(definition: CommandDefinition, description: string) {
    const ansi = ansiFor(this.stdout);
    const usage = [definition.name, definition.options.length ? "[options]" : "", ...definition.arguments.map((argument) => {
      const shown = `<${argument.name}>${argument.list ? "..." : ""}`;

      return argument.required ? shown : `[${shown}]`;
    })].filter(Boolean).join(" ");
    const rows: [string, string][] = [
      ...definition.arguments.map((argument): [string, string] => [argument.name, `${argument.description}${argument.fallback === null ? "" : ` [default: "${argument.fallback}"]`}`]),
    ];
    const options: [string, string][] = definition.options.map((option) => {
      const value = option.mode == "flag" ? "" : `[=${option.name.toUpperCase()}${option.mode == "list" ? " (multiple values allowed)" : ""}]`;
      const shortcut = option.shortcut ? `-${option.shortcut}, ` : "    ";

      return [`${shortcut}--${option.name}${value}`, `${option.description}${option.fallback === null ? "" : ` [default: "${option.fallback}"]`}`];
    });

    options.push(["-h, --help", "Display help for the command"]);

    const width = Math.max(...[...rows, ...options].map(([name]) => name.length)) + 2;
    const lines = [];

    if(description)
      lines.push(styled("Description:", "yellow", ansi), `  ${description}`, "");

    lines.push(styled("Usage:", "yellow", ansi), `  ${usage}`, "");

    if(rows.length)
      lines.push(styled("Arguments:", "yellow", ansi), ...rows.map(([name, text]) => `  ${styled(name.padEnd(width), "green", ansi)}${text}`), "");

    lines.push(styled("Options:", "yellow", ansi), ...options.map(([name, text]) => `  ${styled(name.padEnd(width), "green", ansi)}${text}`));
    this.stdout.write(`${lines.join("\n")}\n`);
  }

  // A command there isn't: what there is like it.
  private unknown(name: string, names: readonly string[]) {
    const like = names.filter((candidate) => candidate.startsWith(name) || candidate.includes(name) || name.includes(candidate.split(":")[0] ?? candidate));

    return `The command "${name}" doesn't exist.${like.length ? ` Did you mean ${like.sort().join(", ")}?` : ""}`;
  }

  private report(error: unknown) {
    const ansi = ansiFor(this.stderr);

    if(error instanceof CommandError) {
      this.stderr.write(`${styled(error.message, "red", ansi)}\n`);
      return;
    }

    const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    const stack = error instanceof Error ? error.stack?.split("\n").slice(1).join("\n") ?? "" : "";

    this.stderr.write(`${styled(text, "red", ansi)}\n${stack ? `${styled(stack, "gray", ansi)}\n` : ""}`);
  }
}
