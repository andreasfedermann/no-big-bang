// Fixture for score-phase-4: a net that ignores the clock and the edges.
import { expect, it } from 'vitest';
import { Product, Stockroom } from '../src/stockroom.js';

const dayLater = (name, daysLeft, freshness) => {
  const [p] = new Stockroom([new Product(name, daysLeft, freshness)]).closeDay();
  return [p.daysLeft, p.freshness];
};

it('milk loses 1', () => expect(dayLater('Milk', 3, 10)).toEqual([2, 9]));
it('vouchers gain near expiry', () =>
  expect(dayLater('Flash Sale Voucher', 3, 10)).toEqual([2, 13]));
