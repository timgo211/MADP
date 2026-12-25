/** Compteurs affichés à la fin de chaque import. */
export class ImportLog {
  read = 0;
  inserted = 0;
  deduplicated = 0;
  private readonly reasons = new Map<string, number>();

  constructor(private readonly source: string) {}

  reject(reason: string): void {
    this.reasons.set(reason, (this.reasons.get(reason) ?? 0) + 1);
  }

  get rejected(): number {
    return [...this.reasons.values()].reduce((sum, n) => sum + n, 0);
  }

  toString(): string {
    const detail = [...this.reasons].map(([reason, n]) => `${reason} ${n}`).join(', ');
    return (
      `[${this.source}] lues ${this.read} | insérées ${this.inserted} | dédupliquées ${this.deduplicated} | ` +
      `rejetées ${this.rejected}${detail ? ` (${detail})` : ''}`
    );
  }
}
