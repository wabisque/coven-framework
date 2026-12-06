import type { CorsSettings, HeaderSettings } from "#routing";

// ---------- Security headers ----------

const FRAMES = ["DENY", "SAMEORIGIN"];

// What `config("security.headers")` says (H42), checked and with its defaults: nosniff, no framing, a referrer policy that keeps paths off other sites, a cross-origin opener
// policy, a permissions policy that turns the powerful features off, and — only over HTTPS — a year of HSTS. Each can be set to `false` (or a different value). A
// Content-Security-Policy is none unless given: as text, or as directives (`{ "default-src": ["'self'"] }`).
export function headerSettingsOf(value: unknown): HeaderSettings {
  const given = value === undefined || value === null ? {} : value;

  if(typeof given != "object" || Array.isArray(given))
    throw new Error("The security configuration's headers must be an object.");

  const { hsts = {}, contentTypeOptions = true, frameOptions = "DENY", referrerPolicy = "strict-origin-when-cross-origin", permissionsPolicy = "camera=(), microphone=(), geolocation=(), payment=()", crossOriginOpenerPolicy = "same-origin", contentSecurityPolicy = false } = given as Record<string, unknown>;
  const settings: { -readonly [Key in keyof HeaderSettings]: HeaderSettings[Key] } = {
    hsts: false, contentTypeOptions: contentTypeOptions !== false, frameOptions: false, referrerPolicy: false, permissionsPolicy: false, crossOriginOpenerPolicy: false, contentSecurityPolicy: false,
  };

  if(hsts !== false) {
    const { maxAge = 31_536_000, includeSubDomains = true, preload = false } = typeof hsts == "object" && hsts !== null ? hsts as Record<string, unknown> : {};

    if(typeof maxAge != "number" || !Number.isInteger(maxAge) || maxAge < 0)
      throw new Error("The security configuration's headers.hsts.maxAge must be a whole number of seconds.");

    if(preload && (maxAge < 31_536_000 || !includeSubDomains))
      throw new Error("headers.hsts.preload needs a maxAge of a year (31536000) or more and includeSubDomains, as browsers' preload lists ask.");

    settings.hsts = { maxAge, includeSubDomains: includeSubDomains !== false, preload: preload === true };
  }

  if(frameOptions !== false) {
    if(typeof frameOptions != "string" || !FRAMES.includes(frameOptions.toUpperCase()))
      throw new Error('The security configuration\'s headers.frameOptions must be "DENY", "SAMEORIGIN" or false.');

    settings.frameOptions = frameOptions.toUpperCase();
  }

  for(const [name, text] of [["referrerPolicy", referrerPolicy], ["permissionsPolicy", permissionsPolicy], ["crossOriginOpenerPolicy", crossOriginOpenerPolicy]] as const) {
    if(text !== false && (typeof text != "string" || /[\r\n]/.test(text)))
      throw new Error(`The security configuration's headers.${name} must be text, or false.`);

    settings[name] = text === false ? false : text as string;
  }

  if(contentSecurityPolicy !== false) {
    if(typeof contentSecurityPolicy == "string")
      settings.contentSecurityPolicy = contentSecurityPolicy;
    else if(typeof contentSecurityPolicy == "object" && contentSecurityPolicy !== null && !Array.isArray(contentSecurityPolicy))
      settings.contentSecurityPolicy = Object.entries(contentSecurityPolicy as Record<string, unknown>).map(([directive, sources]) => `${directive} ${Array.isArray(sources) ? sources.join(" ") : String(sources)}`.trim()).join("; ");
    else
      throw new Error("The security configuration's headers.contentSecurityPolicy must be text, directives, or false.");

    if(/[\r\n]/.test(settings.contentSecurityPolicy as string))
      throw new Error("The security configuration's headers.contentSecurityPolicy has a line break in it.");
  }

  return settings;
}

// ---------- CORS ----------

// What `config("cors")` says (H42): which pages of other origins may call the API from a browser. Nothing is allowed unless `allowedOrigins` (or `allowedOriginsPatterns`) says —
// Ledger's page and its API are one origin, and needs none. `paths` limits it to some paths (`["api/*"]`; all if left out).
export function corsSettingsOf(value: unknown): CorsSettings | null {
  if(value === undefined || value === null || value === false)
    return null;

  if(typeof value != "object" || Array.isArray(value))
    throw new Error("The cors configuration must be an object: config/cors.ts's default export.");

  const { paths = [], allowedOrigins = [], allowedOriginsPatterns = [], allowedMethods = ["*"], allowedHeaders = ["*"], exposedHeaders = [], maxAge = 0, supportsCredentials = false } = value as Record<string, unknown>;
  const list = (name: string, given: unknown): string[] => {
    const entries = typeof given == "string" ? given.split(",").map(entry => entry.trim()).filter(Boolean) : given;

    if(!Array.isArray(entries) || entries.some(entry => typeof entry != "string"))
      throw new Error(`The cors configuration's ${name} must be a list of text.`);

    return entries as string[];
  };
  const origins = list("allowedOrigins", allowedOrigins).map(origin => origin == "*" ? origin : origin.replace(/\/+$/, "").toLowerCase());
  const patterns = list("allowedOriginsPatterns", allowedOriginsPatterns);

  if(typeof maxAge != "number" || !Number.isInteger(maxAge) || maxAge < 0)
    throw new Error("The cors configuration's maxAge must be a whole number of seconds.");

  if(origins.includes("*") && supportsCredentials === true)
    throw new Error('The cors configuration allows every origin ("*") with credentials, which browsers refuse and which would let any site act as the signed-in user: list the origins.');

  for(const origin of origins)
    if(origin != "*" && !/^https?:\/\/[^\s/]+$/i.test(origin))
      throw new Error(`The cors configuration's allowedOrigins has "${origin}", which isn't an origin: its scheme and host, as https://ledger.example.`);

  return {
    paths: list("paths", paths).map(path => path.replace(/^\/+/, "")),
    origins,
    patterns: patterns.map(pattern => new RegExp(pattern, "i")),
    methods: list("allowedMethods", allowedMethods).map(method => method.toUpperCase()),
    headers: list("allowedHeaders", allowedHeaders),
    exposed: list("exposedHeaders", exposedHeaders),
    maxAge,
    credentials: supportsCredentials === true,
  };
}

// Whether a path is one the CORS settings cover: each of `paths` a prefix or a pattern ending `*` ("api/*"); none listed is every path.
export function corsCovers(settings: CorsSettings, path: string): boolean {
  const plain = path.replace(/^\/+/, "");

  return settings.paths.length == 0 || settings.paths.some(pattern => pattern.endsWith("*") ? plain.startsWith(pattern.slice(0, -1)) : plain == pattern);
}

export function corsAllows(settings: CorsSettings, origin: string): boolean {
  const clean = origin.replace(/\/+$/, "").toLowerCase();

  return settings.origins.includes("*") || settings.origins.includes(clean) || settings.patterns.some(pattern => pattern.test(origin));
}
