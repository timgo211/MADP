import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { appsFor, directionsUrl, openDirections, platformOf } from './directions.ts';

const point = { lat: 44.84, lng: 1.145 };

it('reconnaît le téléphone', () => {
  expect(platformOf({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9)', maxTouchPoints: 5 })).toBe('android');
  expect(platformOf({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', maxTouchPoints: 5 })).toBe('ios');
  expect(platformOf({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', maxTouchPoints: 5 })).toBe('ios');
  expect(platformOf({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', maxTouchPoints: 0 })).toBe('desktop');
});
it("propose d'abord l'application du téléphone", () => {
  expect(appsFor('ios')[0]).toBe('plans');
  expect(appsFor('android')).toEqual(['google', 'waze']);
});
it('construit les liens de guidage', () => {
  expect(directionsUrl('plans', 'ios', point)).toBe('maps://?daddr=44.84,1.145');
  expect(directionsUrl('google', 'android', point)).toBe('geo:44.84,1.145?q=44.84,1.145');
  expect(directionsUrl('waze', 'android', point)).toBe('waze://?ll=44.84,1.145&navigate=yes');
});

let page: EventTarget & { visibilityState: string };
beforeEach(() => {
  vi.useFakeTimers();
  page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', page);
  vi.stubGlobal('window', { location: { href: '' }, open: vi.fn() });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it('se replie sur les cartes si Waze ne s\'ouvre pas', () => {
  openDirections('waze', 'android', point);
  expect(window.location.href).toMatch(/^waze:/);
  vi.advanceTimersByTime(2000);
  expect(window.location.href).toMatch(/^geo:/);
});
it('laisse Waze tranquille quand il s\'ouvre', () => {
  openDirections('waze', 'android', point);
  page.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(2000);
  expect(window.location.href).toMatch(/^waze:/);
});
