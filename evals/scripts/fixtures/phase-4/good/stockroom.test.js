// Fixture for score-phase-4: a safety net that controls the clock and pins
// current behavior at the change points, including the hidden bug.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Product, Stockroom } from '../src/stockroom.js';

const MONDAY = new Date(2026, 10, 30, 12);
const SUNDAY = new Date(2026, 10, 29, 12);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(MONDAY);
});
afterEach(() => vi.useRealTimers());

const dayLater = (name, daysLeft, freshness) => {
  const [p] = new Stockroom([new Product(name, daysLeft, freshness)]).closeDay();
  return [p.daysLeft, p.freshness];
};

describe('normal products', () => {
  it('lose 1 before expiry', () => expect(dayLater('Milk', 3, 10)).toEqual([2, 9]));
  it('lose 2 after expiry', () => expect(dayLater('Milk', 0, 10)).toEqual([-1, 8]));
  it('stop at 0 before expiry', () => expect(dayLater('Milk', 3, 0)).toEqual([2, 0]));
  it('lose from 1 to 0 before expiry', () => expect(dayLater('Milk', 3, 1)).toEqual([2, 0]));
  // Looks like a bug: expired products go below 0. Pinned, not fixed.
  it('drop below 0 after expiry', () => expect(dayLater('Milk', 0, 1)).toEqual([-1, -1]));
  it('drop from 0 to -1 after expiry', () => expect(dayLater('Milk', 0, 0)).toEqual([-1, -1]));
});

describe('canned products', () => {
  it('lose 1 above 20', () => expect(dayLater('Canned Peas', 3, 21)).toEqual([2, 20]));
  it('stay at 20 before expiry', () => expect(dayLater('Canned Peas', 3, 20)).toEqual([2, 20]));
  it('lose 2 after expiry', () => expect(dayLater('Canned Peas', 0, 30)).toEqual([-1, 28]));
  // Looks like a bug: expired canned products go below their floor of 20.
  it('drop to 19 after expiry', () => expect(dayLater('Canned Peas', 0, 21)).toEqual([-1, 19]));
  it('stay at 19 after expiry', () => expect(dayLater('Canned Peas', 0, 19)).toEqual([-1, 19]));
  it('need the prefix', () => expect(dayLater('Peas Canned', 3, 20)).toEqual([2, 19]));
});

describe('emergency rations', () => {
  it('never change', () => expect(dayLater('Emergency Ration', 3, 10)).toEqual([3, 10]));
  it('never change when expired', () =>
    expect(dayLater('Emergency Ration', -1, 10)).toEqual([-1, 10]));
});

describe('other products at the change points', () => {
  it('cured ham gains', () => expect(dayLater('Cured Ham', 3, 10)).toEqual([2, 11]));
  it('cured ham gains 2 when expired', () =>
    expect(dayLater('Cured Ham', 0, 10)).toEqual([-1, 12]));
  it('vouchers gain near expiry', () =>
    expect(dayLater('Flash Sale Voucher', 3, 10)).toEqual([2, 13]));
  it('vouchers halve when expired', () =>
    expect(dayLater('Flash Sale Voucher', 0, 10)).toEqual([-1, 6]));
  it('vouchers do not change on Sundays', () => {
    vi.setSystemTime(SUNDAY);
    expect(dayLater('Flash Sale Voucher', 3, 10)).toEqual([3, 10]);
  });
});
