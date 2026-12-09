// A form request with a file (H67): the file is validated with the fields, kept whole through prepareForValidation()'s merge(), validated() and safe(), and can still be stored.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { FormRequest, UploadedFile } = await import("@coven-js/http");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { createTestClient } = await import("@coven-js/testing");

class AvatarRequest extends FormRequest.rules({ title: "required|string", photo: "required|image|max:10" }) {
  prepareForValidation() {
    this.merge({ title: this.string("title").trim() });
  }
}

class AvatarController {
  static requests = { store: AvatarRequest };

  store(request) {
    const file = request.validated("photo");
    const safe = request.safe();

    return {
      title: request.validated("title"),
      isFile: file instanceof UploadedFile,
      type: file.type,
      width: file.width,
      input: request.file("photo") === file,
      safeOnly: safe.only("photo").photo === file,
      safeAll: safe.all().photo === file,
      stored: typeof file.hashName() == "string",
    };
  }
}

const app = new Application({ providers: [RoutingServiceProvider] });

Route.post("/avatar", [AvatarController, "store"]);

const client = await createTestClient(app);
const json = { headers: { accept: "application/json" } };

try {
  const sent = await client.postMultipart("/avatar", { title: "  Mine  ", photo: UploadedFile.fakeImage("me.png", 40, 30) }, json);

  check("a file survives the form request: validated(), safe(), and prepareForValidation()'s merge()", sent.status == 200 && sent.json("title") == "Mine" && sent.json("isFile") && sent.json("type") == "image/png" && sent.json("width") == 40 && sent.json("input") && sent.json("safeOnly") && sent.json("safeAll"), sent.body);

  const refused = await client.postMultipart("/avatar", { title: "x", photo: UploadedFile.fake("me.png", "<?php", { type: "image/png" }) }, json);

  check("a file that isn't what it says fails the rules: 422, with the field's message", refused.status == 422 && refused.json("errors.photo.0") == "The photo field must be an image.", refused.body);
  check("a missing file is required", (await client.postMultipart("/avatar", { title: "x" }, json)).status == 422);
} finally {
  await client.close();
}
