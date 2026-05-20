import { Readable } from 'node:stream';
import type { ErrorTraceEntry, ManaTemplateOptions, ResponseOptions, SanitizeHttpPathOptions } from '#!';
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

export function clone<TValue = any>(value: TValue): TValue {
  if (typeof value != 'object' || !value) return value;

  if (value instanceof Buffer)
    return Buffer.from(value) as TValue;

  if (value instanceof Map)
    return new Map(value.entries().map(clone)) as TValue;

  if (value instanceof RegExp)
    return new RegExp(value) as TValue;

  if (value instanceof Set)
    return new Set(value.values().map(clone)) as TValue;

  const object = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
  const descriptors = Object.getOwnPropertyDescriptors(value);

  for (const key in descriptors)
    Object.defineProperty(object, key, { ...descriptors[key], value: clone(descriptors[key].value) });

  return object;
}

export function encodeHtmlEntities(value: string): string {
  return value.replace(/[\u00A0-\u9999<>\&]/g, char => `&#x${char.charCodeAt(0).toString(16)};`);
}

export function generateTrace(error: Error): ErrorTraceEntry[] {
  const trace = [] as ErrorTraceEntry[];
  const lines = toLines(error.stack ?? '');
  const previewRegexp = /^(?<file>.*):(?<line>\d+)$/;
  const caretRegexp = /^[^\S\n\r]*\^+$/;
  const genericRegexp = /at (?:(?<function>.+) \((?<file>.*):(?<line>\d+):(?<column>\d+)\)|(?<file0>.*):(?<line0>\d+):(?<column0>\d+))/;

  for (let index = 0; index < lines.length; index++) {
    let match = lines[index].match(previewRegexp);

    if (match && lines[index + 2]?.match(caretRegexp)) {
      const { file = '', line } = match.groups!;
      const column = lines[index + 2].length - lines[index + 2].trimStart().length + 1;
      const span = lines[index + 2].trim().length;

      trace.push({
        source: {
          index,
          lines: lines.slice(index, index + 3),
        },
        function: '<module>',
        file,
        line: Number(line),
        column,
        span,
        anonymous: true,
        preview: true,
      });

      continue;
    }

    match = lines[index].match(genericRegexp);

    if (match) {
      const { function: func = '<anonymous>', file = match.groups!.file0, line = match.groups!.line0, column = match.groups!.column0 } = match.groups!;

      trace.push({
        source: {
          index,
          lines: lines.slice(index, index + 1),
        },
        function: func,
        file,
        line: Number(line),
        column: Number(column),
        span: 1,
        anonymous: !match.groups!.function,
        preview: false,
      });
    }
  }

  return trace;
}

export function sanitizeHttpPath(path: string, options: SanitizeHttpPathOptions = {}): string {
  let { trim = false, decode = false, absolute = false } = options;

  if (trim)
    path = new URL(path, 'file://').pathname;

  if (decode)
    path = decodeURIComponent(path);

  return path.replace(/^[\\/]*/g, absolute ? '/' : '').replace(/[\\/]+/g, '/');
}

export function toLines(string: string): string[] {
  return string.split(/\n|\r|\r\n/);
}
