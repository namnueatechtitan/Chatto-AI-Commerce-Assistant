export class QaCapacityExceeded extends Error {}

interface WaitingRequest {
  signal: AbortSignal;
  cancel: () => void;
  resolve: (release: () => void) => void;
}

export class QaAdmission {
  private active = false;
  private readonly waiting: WaitingRequest[] = [];
  private readonly release = () => this.releaseNext();

  async acquire(signal: AbortSignal, queue = true): Promise<() => void> {
    signal.throwIfAborted();
    if (!this.active) {
      this.active = true;
      return this.release;
    }
    if (!queue || this.waiting.length >= 4) throw new QaCapacityExceeded();
    return new Promise((resolve, reject) => {
      const waiter: WaitingRequest = {
        signal,
        resolve,
        cancel: () => {
          const index = this.waiting.indexOf(waiter);
          if (index >= 0) this.waiting.splice(index, 1);
          reject(signal.reason);
        },
      };
      this.waiting.push(waiter);
      signal.addEventListener("abort", waiter.cancel, { once: true });
    });
  }

  private releaseNext(): void {
    const next = this.waiting.shift();
    if (!next) {
      this.active = false;
      return;
    }
    next.signal.removeEventListener("abort", next.cancel);
    next.resolve(this.release);
  }
}
