// The two models have independent local admission and daily budgets.
// Provider quota is authoritative; other callers and process restarts can
// consume or reset this process's estimate.
import { AiGate, AiBusyError, isQuotaError } from './aiGate.mjs';

const pacificDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
});
export function pacificDay(ms) { return pacificDate.format(ms); }
function untilNextPacificDay(now) {
  const day = pacificDay(now);
  let lo = now, hi = now + 26 * 3600000;
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (pacificDay(mid) === day) lo = mid; else hi = mid;
  }
  return Math.max(1, Math.ceil((hi - now) / 1000));
}
export class AiDailyQuotaError extends AiBusyError {
  constructor(seconds) { super(seconds); this.name = 'AiDailyQuotaError'; }
}
export function isDailyQuotaError(error) {
  let details = '';
  try { details = JSON.stringify(error?.details ?? error?.error ?? error ?? ''); } catch { /* no payload */ }
  const message = String(error?.message ?? error) + ' ' + details;
  return /requests?[_ ]?per[_ ]?day|requests?[_ ]?per[_ ]?dayperproject|daily[_ ]?(?:quota|limit)|per day limit|\brpd\b/i.test(message);
}
class ModelSlot {
  constructor(config, now) {
    this.model = config.model;
    this.rpd = config.rpd;
    this.now = now;
    this.gate = new AiGate({...config.gate, now});
    this.day = pacificDay(now());
    this.calls = 0;
    this.dailyBlocked = false;
  }
  checkDaily() {
    const current = pacificDay(this.now());
    if (current !== this.day) {
      this.day = current;
      this.calls = 0;
      this.dailyBlocked = false;
    }
    if (this.dailyBlocked || this.calls >= this.rpd) {
      throw new AiDailyQuotaError(untilNextPacificDay(this.now()));
    }
  }
  async run(invoke) {
    this.checkDaily();
    return this.gate.run(async () => {
      this.checkDaily(); // queue can cross midnight or the local cap
      this.calls += 1; // count every actual generation attempt
      const attemptDay = this.day;
      try {
        return await invoke(this.model);
      } catch (error) {
        if (!isQuotaError(error)) throw error;
        if (isDailyQuotaError(error) && pacificDay(this.now()) === attemptDay) {
          this.dailyBlocked = true;
          this.gate.pause();
          throw new AiDailyQuotaError(untilNextPacificDay(this.now()));
        }
        this.gate.pause();
        throw new AiBusyError(this.gate.retrySeconds());
      }
    });
  }
}
export class AiModelRouter {
  constructor({primary, fallback, now = () => Date.now()}) {
    this.primary = new ModelSlot(primary, now);
    this.fallback = new ModelSlot(fallback, now);
  }
  async run(invoke) {
    try {
      return await this.primary.run(invoke);
    } catch (first) {
      // Only quota/backpressure transfers a request, never auth, parsing,
      // invalid configuration, or arbitrary upstream failures.
      if (!(first instanceof AiBusyError)) throw first;
      try {
        return await this.fallback.run(invoke);
      } catch (second) {
        if (!(second instanceof AiBusyError)) throw second;
        const retry = Math.min(first.retryAfterSeconds, second.retryAfterSeconds);
        if (first instanceof AiDailyQuotaError && second instanceof AiDailyQuotaError) {
          throw new AiDailyQuotaError(retry);
        }
        throw new AiBusyError(retry);
      }
    }
  }
}
