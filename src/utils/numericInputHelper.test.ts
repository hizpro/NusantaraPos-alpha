import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterOnlyDigits,
  filterDecimal,
  formatTableTimestamp,
} from './numericInputHelper.ts';

test('filterOnlyDigits removes all alphabets and special characters', () => {
  assert.equal(filterOnlyDigits('123abc456'), '123456');
  assert.equal(filterOnlyDigits('Rp 50.000'), '50000');
  assert.equal(filterOnlyDigits('abcXYZ'), '');
  assert.equal(filterOnlyDigits('0812-3456-7890'), '081234567890');
});

test('filterDecimal preserves single decimal point and strips alphabets', () => {
  assert.equal(filterDecimal('12.5%'), '12.5');
  assert.equal(filterDecimal('abc10.75def'), '10.75');
  assert.equal(filterDecimal('1.2.3'), '1.23');
});

test('formatTableTimestamp returns formatted Indonesian date string with WIB', () => {
  const formatted = formatTableTimestamp('2026-10-20T14:30:00Z');
  assert.ok(formatted.includes('WIB'));
});
