import type Application from "#foundation/Application";

// The Application app() gives (H50): the one that booted last, as config()'s configuration is.
let current: Application | null = null;

export function setCurrentApplication(app: Application) {
  current = app;
}

export function currentApplication(): Application {
  if(!current)
    throw new Error("app() has no application to give: boot one first (`await createApp().boot()`).");

  return current;
}
