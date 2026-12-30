export class AiBusyError extends Error {
  readonly retryAfterSeconds: number;
  constructor(retryAfterSeconds?: number);
}
export class AiGate {
  constructor(config?: { rpm?: number; concurrency?: number; queueLimit?: number; waitMs?: number; windowMs?: number; cooldownMs?: number; now?: () => number });
  run<T>(work: () => Promise<T>): Promise<T>;
  pause(): void;
  retrySeconds(): number;
}
export function isQuotaError(error: unknown): boolean;
