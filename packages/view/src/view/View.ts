import ViewManager from "#view/ViewManager";
import { viewApplication } from "#internal/view";

// The View facade (H51), as Laravel's: the views of the app that last registered ViewServiceProvider. `View.render("invoices.show", { invoice })` is the HTML of resources/views/invoices/show.mana,
// the data its props; `View.exists("invoices.show")` says whether there is one.
export default class View {
  static render(name: string, data: Readonly<Record<string, unknown>> = {}): Promise<string> {
    return viewApplication().make(ViewManager).render(name, data);
  }

  static exists(name: string): boolean {
    return viewApplication().make(ViewManager).exists(name);
  }
}
