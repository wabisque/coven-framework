import Command from "#console/Command";
import { generated, mailStub, writeNewFile } from "#internal/generators";

// `make:mail` (H68), as Laravel's: a new email (a Mailable) in `app/Mail/`.
export default class MakeMailCommand extends Command.signature(`make:mail
  {name : The mail's class, as WelcomeMail}`) {
  override readonly description = "Make a new mailable";

  async handle() {
    const { relative, className } = generated("mail", "app/Mail", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, mailStub(className));
    this.info(`Made ${relative}.`);

    return 0;
  }
}
