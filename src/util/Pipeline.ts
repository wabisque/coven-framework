import type { PipelineAdvance, PipelinePipe, PipelinePump } from '#!';

export default class Pipeline<TInput = any, TOutput = any> {
  private done: boolean;
  private readonly input: TInput;
  private output?: TOutput;
  private readonly pipes: PipelinePipe<TInput, TOutput>[];
  private readonly pump: PipelinePump<TInput, TOutput>;

  constructor(input: TInput, pump: PipelinePump<TInput, TOutput>, pipes: PipelinePipe<TInput, TOutput>[] = []) {
    this.input = input;
    this.pump = pump;
    this.pipes = pipes;

    this.done = false;
  }

  async run(): Promise<TOutput> {
    return await this.advance();
  }

  private async advance(index: number = 0): Promise<TOutput> {
    if (this.done)
      return this.output!;

    if (index >= this.pipes.length) {
      this.output = await this.pump(this.input);
      this.done = true;

      return this.output;
    }

    let pipe = this.pipes[index];
    const args: [TInput, PipelineAdvance<TOutput>] = [this.input, () => this.advance(index + 1)];

    if (Array.isArray(pipe)) {
      const [first, ...trail] = pipe;

      pipe = first;
      args.push(...trail);
    }

    return await (typeof pipe == 'function' ? pipe(...args) : pipe.handle(...args));
  }
}
