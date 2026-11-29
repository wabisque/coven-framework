// @hex-js/hex: all of Hex an app needs, from the packages it's made of.
import type { AnyModel, LoadedRelations } from "@hex-js/database";

export * from "@hex-js/auth";
export * from "@hex-js/broadcasting";
export * from "@hex-js/backup";
export * from "@hex-js/cache";
export * from "@hex-js/collections";
export * from "@hex-js/config";
export * from "@hex-js/console";
export * from "@hex-js/container";
export * from "@hex-js/database";
export * from "@hex-js/events";
export * from "@hex-js/foundation";
export * from "@hex-js/hashing";
export * from "@hex-js/health";
export * from "@hex-js/http";
export * from "@hex-js/log";
export * from "@hex-js/pdf";
export * from "@hex-js/queue";
export * from "@hex-js/mail";
export * from "@hex-js/notifications";
export * from "@hex-js/routing";
export * from "@hex-js/schedule";
export * from "@hex-js/session";
export * from "@hex-js/spreadsheets";
export * from "@hex-js/support";
export * from "@hex-js/validation";
export * from "@hex-js/websockets";

// A resource's model's relations (H24), for JsonResource's whenLoaded(): @hex-js/http can't know models, nor
// @hex-js/database resources, so the package that has both says.
declare module "@hex-js/http" {
  interface ResourceRelations<TResource> {
    relations: TResource extends AnyModel ? LoadedRelations<TResource> : Readonly<Record<string, unknown>>;
  }
}
