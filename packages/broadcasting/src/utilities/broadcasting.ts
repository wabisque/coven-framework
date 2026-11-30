import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Application } from "@coven-js/foundation";
import BroadcastManager from "#broadcasting/BroadcastManager";

// Reads the file that says who may listen to which private channel (`routes/channels.ts`, or `broadcasting.channels`'s): a module whose default export is a
// function, given the BroadcastManager, which calls its `channel()`. No file is no channels; a file that isn't one is an error.
export async function loadChannels(app: Application): Promise<void> {
  const manager = app.make(BroadcastManager);
  const path = join(app.basePath, manager.config.channels);
  const module: unknown = await import(pathToFileURL(path).href).catch((error: unknown) => {
    if(error instanceof Error && "code" in error && error.code == "ERR_MODULE_NOT_FOUND" && error.message.includes(path))
      return null;

    throw error;
  });

  if(module === null)
    return;

  const define = typeof module == "object" && module !== null && "default" in module ? module.default : undefined;

  if(typeof define != "function")
    throw new Error(`${path} must export a function by default, which is given the broadcasting: export default function(broadcast: BroadcastManager) { broadcast.channel("user.{id}", …); }.`);

  await define(manager);
}
