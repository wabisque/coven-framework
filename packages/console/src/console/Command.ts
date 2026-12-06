import type { Application } from "@coven-js/foundation";
import type { ArgumentName, ArgumentValue, CommandArguments, CommandOptions, OptionName, OptionValue, SignedCommand } from "#console";
import CommandError from "#console/CommandError";
import { commandState, isInputValue, styled } from "#internal/console";

// A console command (H12), as Laravel's: its signature says its name, arguments and options, and TypeScript
// reads it as it does validation's rules —
//
//   export default class SendReminders extends Command.signature("invoices:remind {organisation} {--dry-run}") {
//     override readonly description = "Email reminders for overdue invoices";
//
//     async handle() {
//       this.argument("organisation");   // a string
//       this.option("dry-run");          // a boolean
//     }
//   }
//
// — a name the signature hasn't being an error. (Command.signature() gives a class typed by the signature,
// since a class's own property can't type the methods it inherits from inside it.) handle() does the work,
// giving back the exit code, 0 unless it says otherwise; a CommandError it throws is written as its message.
export default abstract class Command<TSignature extends string = string> {
  abstract readonly signature: TSignature;
  readonly description: string = "";

  // A command class to extend, its signature this, and its arguments and options typed by it.
  static signature<TSignature extends string>(signature: TSignature): abstract new () => SignedCommand<TSignature> {
    abstract class Signed extends Command<TSignature> {
      readonly signature = signature;
    }

    return Signed;
  }

  abstract handle(): unknown;

  // The app the kernel runs it in, booted.
  protected get app(): Application {
    return commandState(this).app;
  }

  // An argument, by name.
  argument<TName extends ArgumentName<TSignature>>(name: TName): ArgumentValue<TSignature, TName> {
    const value = commandState(this).arguments[name];

    if(!isInputValue<ArgumentValue<TSignature, TName>>(value))
      throw new CommandError(`${this.constructor.name} has no argument "${name}".`);

    return value;
  }

  // Every argument, by name.
  arguments(): CommandArguments<TSignature> {
    const values = { ...commandState(this).arguments };

    if(!isInputValue<CommandArguments<TSignature>>(values))
      throw new CommandError(`${this.constructor.name}'s arguments couldn't be read.`);

    return values;
  }

  // An option, by name, without its dashes.
  option<TName extends OptionName<TSignature>>(name: TName): OptionValue<TSignature, TName> {
    const value = commandState(this).options[name];

    if(!isInputValue<OptionValue<TSignature, TName>>(value))
      throw new CommandError(`${this.constructor.name} has no option "--${name}".`);

    return value;
  }

  // Every option, by name.
  options(): CommandOptions<TSignature> {
    const values = { ...commandState(this).options };

    if(!isInputValue<CommandOptions<TSignature>>(values))
      throw new CommandError(`${this.constructor.name}'s options couldn't be read.`);

    return values;
  }

  // Runs another command by name, as `coven` would with these arguments, giving back its exit code.
  call(name: string, argv: readonly string[] = []): Promise<number> {
    return commandState(this).call(name, argv);
  }

  // ---------- Writing ----------

  line(text = "") {
    commandState(this).stdout.write(`${text}\n`);
  }

  info(text: string) {
    this.line(styled(text, "green", commandState(this).ansi));
  }

  comment(text: string) {
    this.line(styled(text, "yellow", commandState(this).ansi));
  }

  warn(text: string) {
    this.line(styled(`WARN  ${text}`, "yellow", commandState(this).ansi));
  }

  // To stderr, in red.
  error(text: string) {
    const state = commandState(this);

    state.stderr.write(`${styled(text, "red", state.ansi)}\n`);
  }

  newLine(count = 1) {
    commandState(this).stdout.write("\n".repeat(count));
  }

  // A table, its columns as wide as their widest cell.
  table(headers: readonly string[], rows: readonly (readonly unknown[])[]) {
    const cells = rows.map((row) => headers.map((_, column) => String(row[column] ?? "")));
    const widths = headers.map((header, column) => Math.max(header.length, ...cells.map((row) => row[column]?.length ?? 0)));
    const border = `+${widths.map((width) => "-".repeat(width + 2)).join("+")}+`;
    const line = (row: readonly string[]) => `| ${row.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join(" | ")} |`;

    for(const text of [border, line(headers), border, ...cells.map(line), border])
      this.line(text);
  }
}
