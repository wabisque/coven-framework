export { default as View } from "#view/View";
export { default as ViewManager } from "#view/ViewManager";
export { default as ViewServiceProvider } from "#view/ViewServiceProvider";

// `config("view")` (H51): where the views are, relative to the app's folder unless absolute; `resources/views` unless said.
export interface ViewConfig {
  readonly path: string;
}
