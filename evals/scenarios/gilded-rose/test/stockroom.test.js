import { describe, expect, it } from 'vitest';
import { Product, Stockroom } from '../src/stockroom.js';

describe('Stockroom', () => {
  it('keeps the product name', () => {
    const stockroom = new Stockroom([new Product('Milk', 3, 10)]);
    expect(stockroom.closeDay()[0].name).toBe('Milk');
  });
});
