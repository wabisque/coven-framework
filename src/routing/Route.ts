import type { HttpMethod, RouteAction } from '#!';

export default class Route<TController extends new () => any> {
  readonly action: RouteAction<TController>;
  readonly methods: '*' | readonly HttpMethod[];
  readonly middleware: any;
  readonly name: string | null;
  readonly priority: number;
  readonly signature: string;
  readonly specificity: number;
}
