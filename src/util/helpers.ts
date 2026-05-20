import { Readable } from 'node:stream';
import type { ManaTemplateOptions, ResponseOptions } from '#!';
import { type Configuration } from '#config';
import { type Application } from '#core';
import { type Environment } from '#env';
import { ResponseFacade, ViewFacade } from '#facade';
import { getApp } from '#internal/app.js';
import { getConfig } from '#internal/config.js';
import { getRequest } from '#internal/context.js';
import { getEnv } from '#internal/env.js';
import { type ManaView } from '#mana';
import { type Request } from '#request';
import { type Response } from '#response';

export function app(): Application {
  return getApp();
}

export function config(): Configuration;
export function config(key: string, fallback?: any): any;
export function config(key?: string, fallback?: any): any {
  const config = getConfig();

  if (key === undefined)
    return config;

  return config.get(key, fallback);
}

export function env(): Environment;
export function env(key: string, fallback?: any): any;
export function env(key?: string, fallback?: any): any {
  const env = getEnv();

  if (key === undefined)
    return env;

  return env.get(key, fallback);
}

export function request(): Request;
export function request(key: string, fallback?: any): any;
export function request(key?: string, fallback?: any): any {
  const response = getRequest();

  if (key === undefined)
    return response;

  return response.get(key, fallback);
}

export function response(): typeof ResponseFacade;
export function response(options: ResponseOptions): Response;
export function response(body: string | Buffer | Readable | null, options?: ResponseOptions): Response;
export function response(optionsOrBody?: ResponseOptions | string | Buffer | Readable | null, options?: ResponseOptions): typeof ResponseFacade | Response {
  if (optionsOrBody === undefined)
    return ResponseFacade;

  let body: string | Buffer | Readable | null = null;

  if (typeof optionsOrBody == 'string' || Buffer.isBuffer(optionsOrBody) || optionsOrBody instanceof Readable)
    body = optionsOrBody;
  else if (optionsOrBody !== null)
    options = optionsOrBody;

  return ResponseFacade.raw(body, options);
}

export function view(): typeof ViewFacade;
export function view(source: string, options?: ManaTemplateOptions): ManaView;
export function view(source?: string, options?: ManaTemplateOptions): typeof ViewFacade | ManaView {
  if (source === undefined)
    return ViewFacade;

  return ViewFacade.render(source, options);
}
