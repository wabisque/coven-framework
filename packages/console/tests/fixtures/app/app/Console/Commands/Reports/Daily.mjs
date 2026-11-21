import { Command } from "@hex-js/console";

export default class Daily extends Command {
  signature = "reports:daily {--date=}";
  description = "The day's report";

  handle() {
    this.line(`report for ${this.option("date") ?? "today"}`);
    return 3;
  }
}
