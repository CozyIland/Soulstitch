// Währung: Shards und Seelenessenz
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { split, moneyTxt, dropValues } from '../../src/game/currency.ts';

test('10 Shards sind eine Essenz', () => {
  assert.deepEqual(split(25), { essence: 2, shards: 5 });
  assert.deepEqual(split(7), { essence: 0, shards: 7 });
  assert.deepEqual(split(-3), { essence: 0, shards: 0 });
});

test('Kurzschreibweise', () => {
  assert.equal(moneyTxt(25), '◆2 ◇5');
  assert.equal(moneyTxt(30), '◆3');
  assert.equal(moneyTxt(4), '◇4');
  assert.equal(moneyTxt(0), '◇0');
});

test('Belohnung fällt als große und kleine Tropfen', () => {
  assert.deepEqual(dropValues(23), [10, 10, 1, 1, 1]);
  assert.deepEqual(dropValues(1), [1]);
  assert.equal(dropValues(20).reduce((a, b) => a + b, 0), 20);
});
