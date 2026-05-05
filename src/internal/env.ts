import { Environment } from '#env';
import { getApp } from '#internal/app.js';

export function getEnv(): Environment {
  return getApp().make(Environment);
}
