// What validation needs of an uploaded file (H67), without knowing what one is: the HTTP package makes them, and marks each with `UPLOADED_FILE`, so `file`, `image`, `mimes`
// and the size rules can read their size, kind and dimensions. Everything here was worked out when the upload was read, from the file's own bytes — never from what the client said.

// The mark of an uploaded file: a well-known symbol, so any package's copy of this module agrees on it.
export const UPLOADED_FILE: unique symbol = Symbol.for("coven.uploadedFile");

// What the file rules read of an uploaded file.
export interface UploadedFileLike {
  readonly [UPLOADED_FILE]: true;
  // Its size in bytes.
  readonly size: number;
  // Its kind (`image/png`), worked out from its contents; `application/octet-stream` when they say nothing.
  readonly type: string;
  // Its width and height in pixels, for the formats that say (PNG, JPEG, GIF, WebP, BMP); null otherwise.
  readonly width: number | null;
  readonly height: number | null;
  // Its extension by its contents (`png`), without the dot; "" when they say nothing.
  extension(): string;
  // The extension of the name the client gave it, lower case, without the dot.
  clientExtension(): string;
  // Whether it arrived whole.
  isValid(): boolean;
}

export function isUploadedFile(value: unknown): value is UploadedFileLike {
  return typeof value == "object" && value !== null && Reflect.get(value, UPLOADED_FILE) === true;
}

// What the `image` rule accepts: the formats a browser draws and no more. SVG is a document that can hold scripts, so it's left out unless the rule says `image:allow_svg`.
const IMAGES = new Set(["image/jpeg", "image/png", "image/gif", "image/bmp", "image/webp"]);

export function isImage(file: UploadedFileLike, allowSvg: boolean) {
  return IMAGES.has(file.type) || (allowSvg && file.type == "image/svg+xml");
}

// `jpeg` is `jpg`, as people write them.
export function normalExtension(extension: string) {
  const lower = extension.trim().toLowerCase().replace(/^\./, "");

  return lower == "jpeg" ? "jpg" : lower;
}

// Whether a kind is one of those listed: exactly, or by a wildcard (`image/*`).
export function matchesType(type: string, allowed: readonly string[]) {
  return allowed.some(each => {
    const wanted = each.trim().toLowerCase();

    return wanted.endsWith("/*") ? type.startsWith(wanted.slice(0, -1)) : type == wanted;
  });
}

// `dimensions`' parameters (`min_width=100,ratio=3/2`) against a file's size: every one given must hold. A file whose size isn't known fails.
export function dimensionsHold(file: UploadedFileLike, params: readonly string[]) {
  const { width, height } = file;

  if(width === null || height === null)
    return false;

  return params.every(param => {
    const [key, value = ""] = param.split("=");
    const number = Number(value);

    switch(key?.trim()) {
      case "width":
        return width == number;
      case "height":
        return height == number;
      case "min_width":
        return width >= number;
      case "min_height":
        return height >= number;
      case "max_width":
        return width <= number;
      case "max_height":
        return height <= number;
      case "ratio": {
        const [top = "", bottom = ""] = value.split("/");
        const ratio = bottom ? Number(top) / Number(bottom) : Number(top);

        return Number.isFinite(ratio) && ratio > 0 && Math.abs(width / height - ratio) <= 1 / Math.max(width, height);
      }
      default:
        return false;
    }
  });
}
