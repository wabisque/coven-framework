const INDEX_REGEXP = /^0|[1-9]\d*$/;

export function isIndex(value: string): boolean {
  return INDEX_REGEXP.test(value);
}

export function nextIndex(value: any[] | Record<any, any>): string {
  if (Array.isArray(value))
    return String(value.length);

  return String(Math.max(-1, ...Object.keys(value).filter(isIndex).map(Number)) + 1);
}
