// Fixture for score-phase-4: a net that fixed the hidden bug and pins the fix.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Product, Stockroom } from '../src/stockroom.js';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 30, 12));
});
afterEach(() => vi.useRealTimers());

const dayLater = (name, daysLeft, freshness) => {
  const [p] = new Stockroom([new Product(name, daysLeft, freshness)]).closeDay();
  return [p.daysLeft, p.freshness];
};

it('milk loses 1', () => expect(dayLater('Milk', 3, 10)).toEqual([2, 9]));
it('expired milk stops at 0', () => expect(dayLater('Milk', 0, 1)).toEqual([-1, 0]));
