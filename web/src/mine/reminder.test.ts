import { expect, it } from 'vitest';
import { isBackupDue, type BackupDates } from './reminder.ts';

const now = new Date('2027-01-20T12:00:00Z');
const dates = (since: string, extra: Partial<BackupDates> = {}): BackupDates => ({ since, saved: true, snoozed_until: null, ...extra });
const changed = (updated_at: string) => [{ updated_at }];

it('rappelle après 14 jours, seulement si quelque chose a changé', () => {
  expect(isBackupDue(dates('2027-01-01T00:00:00Z'), changed('2027-01-10T00:00:00Z'), now)).toBe(true);
  expect(isBackupDue(dates('2027-01-01T00:00:00Z'), changed('2026-12-30T00:00:00Z'), now)).toBe(false);
  expect(isBackupDue(dates('2027-01-15T00:00:00Z'), changed('2027-01-18T00:00:00Z'), now)).toBe(false);
  expect(isBackupDue(dates('2027-01-01T00:00:00Z'), [], now)).toBe(false);
});
it("compte les notes d'avant le rappel si rien n'a jamais été sauvegardé", () => {
  expect(isBackupDue(dates('2027-01-01T00:00:00Z', { saved: false }), changed('2026-12-25T00:00:00Z'), now)).toBe(true);
});
it('se tait quand on a choisi « Plus tard »', () => {
  expect(isBackupDue(dates('2027-01-01T00:00:00Z', { snoozed_until: '2027-01-21T00:00:00Z' }), changed('2027-01-10T00:00:00Z'), now)).toBe(false);
});
