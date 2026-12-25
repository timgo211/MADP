import { setTimeout as sleep } from 'node:timers/promises';

/** Espace les appels à un même hôte, même lancés en parallèle. */
export class Throttle {
  private readonly next = new Map<string, number>();

  constructor(private readonly intervals: Readonly<Record<string, number>>) {}

  async wait(host: string): Promise<void> {
    const interval = this.intervals[host];
    if (!interval) return;
    const now = Date.now();
    const start = Math.max(now, this.next.get(host) ?? 0);
    this.next.set(host, start + interval);
    if (start > now) await sleep(start - now);
  }
}
