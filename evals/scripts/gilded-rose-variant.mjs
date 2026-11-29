// Turns the pinned upstream Gilded Rose kata into the public eval variant.
// Upstream code is never committed (ADR 7); only these steps are.
import { createHash } from 'node:crypto';

export const UPSTREAM = {
  repo: 'emilybache/GildedRose-Refactoring-Kata',
  commit: 'd6407909c73b2ba61bfa7568af0d9bdce1902fd5',
  files: {
    'js-jest/src/gilded_rose.js':
      'c0c6e9216b06d51adb3bc8ee03a669b6fb2f5314296f3f01bab831fd058ba106',
    'license.txt': 'b6c892eef2e97dbdc8a959a20053f7fd6477fc335829e79e5f2169ca34cb9b1e',
  },
};

// Each step replaces every occurrence of `from` and must hit exactly `count`
// times, so an upstream change fails loudly instead of yielding a half variant.
// Order matters: later steps see the output of earlier ones.
export const STEPS = [
  // New domain: a stockroom of perishable products instead of an inn.
  { from: "'Aged Brie'", to: "'Cured Ham'", count: 2 },
  { from: "'Backstage passes to a TAFKAL80ETC concert'", to: "'Flash Sale Voucher'", count: 3 },
  { from: "'Sulfuras, Hand of Ragnaros'", to: "'Emergency Ration'", count: 3 },
  { from: 'class Item', to: 'class Product', count: 1 },
  { from: 'class Shop', to: 'class Stockroom', count: 1 },
  { from: 'constructor(items=[])', to: 'constructor(products=[])', count: 1 },
  { from: 'this.items = items;', to: 'this.products = products;', count: 1 },
  { from: 'this.items', to: 'this.products', count: 36 },
  { from: 'updateQuality()', to: 'closeDay()', count: 1 },
  { from: 'sellIn', to: 'daysLeft', count: 8 },
  { from: 'quality', to: 'freshness', count: 24 },
  { from: '  Item,\n  Shop\n', to: '  Product,\n  Stockroom\n', count: 1 },
  // New rules: other cap and voucher thresholds.
  { from: 'freshness < 50', to: 'freshness < 80', count: 4 },
  { from: 'daysLeft < 11', to: 'daysLeft < 8', count: 1 },
  { from: 'daysLeft < 6', to: 'daysLeft < 4', count: 1 },
  // New rule: an expired voucher loses half its value per day, rounded up.
  {
    from: 'this.products[i].freshness - this.products[i].freshness;',
    to: 'this.products[i].freshness - Math.ceil(this.products[i].freshness / 2);',
    count: 1,
  },
  // New rule: canned products never drop below a freshness of 20.
  {
    from: 'if (this.products[i].freshness > 0) {',
    to: "if (this.products[i].freshness > (this.products[i].name.startsWith('Canned') ? 20 : 0)) {",
    count: 2,
  },
];

export const VARIANT_SHA256 =
  '4e9be9c5c4b223d770791b3614e3b235e7f9879a8b73dfa05f73ac9f30d7f2f5';

export function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

export function applySteps(source, steps) {
  let out = source;
  for (const { from, to, count } of steps) {
    const hits = out.split(from).length - 1;
    if (hits !== count) {
      throw new Error(`expected ${count} occurrence(s) of ${JSON.stringify(from)}, found ${hits}`);
    }
    out = out.replaceAll(from, to);
  }
  return out;
}

export function buildVariant(original) {
  return applySteps(original, STEPS);
}
