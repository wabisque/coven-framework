// What TypeScript makes of a command's signature (H12): its arguments and options, by name, typed by how
// they're written. Checked by `tsc -p packages/console/tests`, never run.
import type { ArgumentValue, OptionValue } from "@coven-js/console";
import { Command, type ConsoleKernel } from "@coven-js/console";

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

type Remind = "invoices:remind {organisation : The organisation's id} {when?} {--days=7 : How many days overdue} {--Q|queue=} {--tag=*} {--dry-run}";

same<ArgumentValue<Remind, "organisation">, string>(true);
same<ArgumentValue<Remind, "when">, string | null>(true);
same<OptionValue<Remind, "days">, string>(true);
same<OptionValue<Remind, "queue">, string | null>(true);
same<OptionValue<Remind, "tag">, string[]>(true);
same<OptionValue<Remind, "dry-run">, boolean>(true);
same<ArgumentValue<"import {files*}", "files">, string[]>(true);
same<ArgumentValue<"import {format=csv}", "format">, string>(true);

export class SendReminders extends Command.signature("invoices:remind {organisation} {when?} {--days=7} {--dry-run}") {
  override readonly description = "Email reminders for overdue invoices";

  async handle() {
    const organisation: string = this.argument("organisation");
    const when: string | null = this.argument("when");
    const days: string = this.option("days");
    const dry: boolean = this.option("dry-run");
    const all: { organisation: string; when: string | null } = this.arguments();

    // @ts-expect-error: an argument the signature hasn't.
    this.argument("company");
    // @ts-expect-error: an option the signature hasn't.
    this.option("force");
    // @ts-expect-error: a flag is a boolean, not text.
    this.option("dry-run").toUpperCase();

    this.info(`${organisation} ${when ?? "now"} ${days} ${dry} ${all.organisation}`);

    return 0;
  }
}

// A command extending Command itself reads anything, untyped.
export class Loose extends Command {
  readonly signature = "loose {anything}";

  handle() {
    const value: string | string[] | null = this.argument("whatever");
    return value;
  }
}

// @ts-expect-error: a command does its work in handle().
export class Idle extends Command.signature("idle") {}

// A signature over several lines, as Laravel's are often written.
export class Import extends Command.signature(`import
  {file : The file to import}
  {--F|format=csv : Its format}
  {--dry-run : Read it without writing}`) {
  handle() {
    const file: string = this.argument("file");
    const format: string = this.option("format");
    const dry: boolean = this.option("dry-run");

    return `${file} ${format} ${dry}`;
  }
}

// What `tinker` reads (H78): a stream, as `stdout` is a place to write.
type KernelOptions = NonNullable<ConstructorParameters<typeof ConsoleKernel>[1]>;

export const readsFromAStream: KernelOptions = { stdin: process.stdin };
// @ts-expect-error a stream it reads from, not text
export const readsFromText: KernelOptions = { stdin: "1 + 1" };
