// Per-process AI request admission control. Every generation attempt passes here.
// Limits are deliberately configurable; match them to the actual project's RPM.
export class AiBusyError extends Error {
  constructor(retryAfterSeconds = 60) {
    super('AI_BUSY');
    this.name = 'AiBusyError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class AiGate {
  constructor({ rpm = 10, concurrency = 3, queueLimit = 16, waitMs = 25000,
    windowMs = 60000, cooldownMs = 60000, now = () => Date.now() } = {}) {
    this.rpm = rpm;
    this.concurrency = concurrency;
    this.queueLimit = queueLimit;
    this.waitMs = waitMs;
    this.windowMs = windowMs;
    this.cooldownMs = cooldownMs;
    this.now = now;
    this.active = 0;
    this.queue = [];
    this.nextStart = 0;
    this.cooldownUntil = 0;
    this.timer = null;
  }
  retrySeconds() {
    return Math.max(1, Math.ceil(Math.max(this.windowMs, this.cooldownUntil - this.now()) / 1000));
  }
  pause() {
    this.cooldownUntil = Math.max(this.cooldownUntil, this.now() + this.cooldownMs);
    // Release waiting HTTP connections instead of silently making them wait.
    for (const job of this.queue.splice(0)) {
      clearTimeout(job.expiry);
      job.reject(new AiBusyError(this.retrySeconds()));
    }
    this.pump();
  }
  run(work) {
    if (this.now() < this.cooldownUntil || this.queue.length >= this.queueLimit) {
      return Promise.reject(new AiBusyError(this.retrySeconds()));
    }
    return new Promise((resolve, reject) => {
      const job = { work, resolve, reject, expiry: null };
      job.expiry = setTimeout(() => {
        const index = this.queue.indexOf(job);
        if (index >= 0) {
          this.queue.splice(index, 1);
          reject(new AiBusyError(this.retrySeconds()));
          this.pump();
        }
      }, this.waitMs);
      this.queue.push(job);
      this.pump();
    });
  }
  pump() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    if (!this.queue.length || this.active >= this.concurrency) return;
    const delay = Math.max(this.nextStart, this.cooldownUntil) - this.now();
    if (delay > 0) {
      this.timer = setTimeout(() => this.pump(), delay);
      return;
    }
    const job = this.queue.shift();
    clearTimeout(job.expiry);
    this.active += 1;
    // Smooth starts, rather than allowing all RPM requests in one burst.
    this.nextStart = this.now() + Math.ceil(this.windowMs / this.rpm);
    Promise.resolve().then(job.work).then(job.resolve, job.reject).finally(() => {
      this.active -= 1;
      this.pump();
    });
    this.pump();
  }
}

export function isQuotaError(error) {
  const status = Number(error?.status ?? error?.code ?? 0);
  const message = String(error?.message ?? error).toLowerCase();
  return status === 429 || /resource[_ ]exhausted|quota|rate limit|too many requests|\b429\b/.test(message);
}
