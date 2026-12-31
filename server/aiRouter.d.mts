import { AiBusyError } from './aiGate.mjs';
type SlotConfig = { model: string; rpd: number; gate: {
  rpm?: number; concurrency?: number; queueLimit?: number; waitMs?: number;
  windowMs?: number; cooldownMs?: number;
} };
export class AiDailyQuotaError extends AiBusyError { constructor(seconds: number); }
export function pacificDay(ms: number): string;
export function isDailyQuotaError(error: unknown): boolean;
export class AiModelRouter {
  constructor(config: {primary: SlotConfig; fallback: SlotConfig; now?: () => number});
  run<T>(invoke: (model: string) => Promise<T>): Promise<T>;
}
