// @coven-js/coven: all of Coven an app needs, from the packages it's made of.
import type { AnyModel, LoadedRelations } from "@coven-js/database";

export * from "@coven-js/auth";
export * from "@coven-js/broadcasting";
export * from "@coven-js/backup";
export * from "@coven-js/cache";
export * from "@coven-js/collections";
export * from "@coven-js/config";
export * from "@coven-js/console";
export * from "@coven-js/container";
export * from "@coven-js/database";
export * from "@coven-js/events";
export * from "@coven-js/foundation";
export * from "@coven-js/hashing";
export * from "@coven-js/health";
export * from "@coven-js/http";
export * from "@coven-js/log";
export * from "@coven-js/pdf";
export * from "@coven-js/queue";
export * from "@coven-js/mail";
export * from "@coven-js/notifications";
export * from "@coven-js/routing";
export * from "@coven-js/schedule";
export * from "@coven-js/session";
export * from "@coven-js/spreadsheets";
export * from "@coven-js/storage";
export * from "@coven-js/support";
export * from "@coven-js/validation";
export * from "@coven-js/view";
export * from "@coven-js/websockets";

// A resource's model's relations (H24), for JsonResource's whenLoaded(): @coven-js/http can't know models, nor
// @coven-js/database resources, so the package that has both says.
declare module "@coven-js/http" {
  interface ResourceRelations<TResource> {
    relations: TResource extends AnyModel ? LoadedRelations<TResource> : Readonly<Record<string, unknown>>;
  }
}
