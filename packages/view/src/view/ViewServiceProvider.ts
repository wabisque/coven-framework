import { ServiceProvider } from "@coven-js/foundation";
import { setViewApplication } from "#internal/view";
import ViewManager from "#view/ViewManager";

// Views (H51): the ViewManager and the View facade, and `view()`.
export default class ViewServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(ViewManager, () => new ViewManager(app));
    setViewApplication(app);
  }
}
