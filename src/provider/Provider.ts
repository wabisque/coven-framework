export default abstract class Provider {
  abstract boot(): Promise<void>;

  abstract register(): void;
}
