import { Configuration } from '#config';
import { getApp } from '#internal/app.js';

export function getConfig(): Configuration {
  return getApp().make(Configuration);
}
