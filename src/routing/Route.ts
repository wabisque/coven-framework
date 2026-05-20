import type { HttpMethod, MiddlewareAssignable, RouteAction, RouteOptions } from '#!';
import { SarkicParser } from '#!/sarkic/index.js';
import { sanitizeHttpPath } from '#util';

export default class Route<TController extends new (...args: any[]) => any = any> {
  readonly action: RouteAction<TController>;
  readonly methods: '*' | HttpMethod[];
  readonly middleware: MiddlewareAssignable[];
  readonly name: string | null;
  readonly priority: number;
  readonly signature: string;
  readonly specificity: number;

  private readonly iRegexp: RegExp;

  get regexp(): RegExp {
    return new RegExp(this.iRegexp);
  }

  constructor(methods: '*' | HttpMethod[], signature: string, action: RouteAction<TController>, options: RouteOptions = {}) {
    let { middleware = [], name = null, priority = 0 } = options;

    if (Array.isArray(methods) && !methods.length)
      throw new TypeError('At least one HTTP method must be specified.');

    const parseResult = new SarkicParser(signature).parse();

    if (priority < -1)
      throw new RangeError(`Invalid priority ${priority}. Priority must be -1 or greater.`);

    this.methods = this.sanitizeMethods(methods);
    this.signature = parseResult.signature;
    this.action = action;
    this.middleware = middleware;
    this.name = name;
    this.priority = priority | 0;

    this.iRegexp = new RegExp(parseResult.pattern);
    this.specificity = parseResult.specificity;
  }

  matches(method: HttpMethod, url: string): Record<string, string> | null {
    if (this.methods == '*' || this.methods.includes(method)) {
      const match = this.iRegexp.exec(sanitizeHttpPath(url, { trim: true }));

      if (match) {
        const params = {} as Record<string, string>;

        for (const key in match.groups) {
          if (match.groups[key])
            params[key] = decodeURIComponent(match.groups[key]);
        }

        return params;
      }
    }

    return null;
  }

  private sanitizeMethods(methods: '*' | HttpMethod[]): '*' | HttpMethod[] {
    if (typeof methods == 'string')
      return methods;

    const result = [] as HttpMethod[];

    for (let index = 0; index < methods.length; index++) {
      if (!result.includes(methods[index]))
        result.push(methods[index]);
    }

    return result;
  }
}
