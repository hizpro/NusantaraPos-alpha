import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  calculateChange,
  calculateLoyaltyPoints,
  getTierDiscount,
  checkExpiryStatus,
  formatRupiah,
  analyzeHourlyTraffic,
  parseSearchboxInput,
  sanitizeNumericInput,
} from './posCalculations.ts';
import type { CartItem, Product, Transaction } from '../types/index.ts';

const mockProductA: Product = {
  id: 'prod-1',
  barcode: '8991234567890',
  sku: 'MKO-001',
  name: 'Minyak Goreng Sania 2L',
  category: 'Kebutuhan Pokok',
  unit: 'pcs',
  costPrice: 28000,
  sellingPrice: 34000,
  stock: 45,
  minStock: 10,
  expiryDate: '2026-12-31',
  locationRack: 'A1-02',
};

const mockProductB: Product = {
  id: 'prod-2',
  barcode: '8999999111222',
  sku: 'SUS-002',
  name: 'Susu Ultra Milk 1000ml',
  category: 'Susu & Olahan',
  unit: 'box',
  costPrice: 16500,
  sellingPrice: 20000,
  stock: 25,
  minStock: 8,
  expiryDate: '2026-10-25',
  locationRack: 'B2-01',
};

test('calculateCartTotals calculates subtotal, discount, and PPN 11% correctly', () => {
  const cart: CartItem[] = [
    { product: mockProductA, quantity: 2, discountPercent: 0, subtotal: 68000 },
    { product: mockProductB, quantity: 1, discountPercent: 10, subtotal: 18000 }, // 20000 - 10% = 18000
  ];

  // subtotal = 34000*2 + 18000 = 86000
  // manualDiscountPercent = 5% -> discountAmount = 86000 * 0.05 = 4300
  // taxableAmount = 86000 - 4300 = 81700
  // tax 11% = 81700 * 0.11 = 8987
  // grandTotal = 81700 + 8987 = 90687
  const result = calculateCartTotals(cart, 5, 11);

  assert.equal(result.subtotal, 86000);
  assert.equal(result.discountAmount, 4300);
  assert.equal(result.taxableAmount, 81700);
  assert.equal(result.taxAmount, 8987);
  assert.equal(result.grandTotal, 90687);
  assert.equal(result.totalItemsCount, 3);
});

test('calculateChange returns correct change and prevents negative values', () => {
  assert.equal(calculateChange(100000, 85000), 15000);
  assert.equal(calculateChange(50000, 85000), 0);
  assert.equal(calculateChange(85000, 85000), 0);
});

test('calculateLoyaltyPoints awards 1 point per Rp 10.000', () => {
  assert.equal(calculateLoyaltyPoints(9999), 0);
  assert.equal(calculateLoyaltyPoints(10000), 1);
  assert.equal(calculateLoyaltyPoints(250000), 25);
  assert.equal(calculateLoyaltyPoints(0), 0);
});

test('getTierDiscount provides tier-based discount percentage', () => {
  assert.equal(getTierDiscount('Platinum'), 5);
  assert.equal(getTierDiscount('Gold'), 3);
  assert.equal(getTierDiscount('Silver'), 1);
  assert.equal(getTierDiscount(undefined), 0);
});

test('checkExpiryStatus classifies expired, critical, warning, and safe items', () => {
  const referenceDate = new Date('2026-10-20T00:00:00Z');

  // Past date
  const expired = checkExpiryStatus('2026-10-18', referenceDate);
  assert.equal(expired.level, 'expired');

  // Within 7 days
  const critical = checkExpiryStatus('2026-10-25', referenceDate);
  assert.equal(critical.level, 'critical');

  // Within 30 days
  const warning = checkExpiryStatus('2026-11-10', referenceDate);
  assert.equal(warning.level, 'warning');

  // More than 30 days
  const safe = checkExpiryStatus('2026-12-31', referenceDate);
  assert.equal(safe.level, 'safe');
});

test('analyzeHourlyTraffic groups transactions and identifies peak and quiet hours', () => {
  const sampleTransactions: Transaction[] = [
    {
      id: 'tx-1',
      invoiceNo: 'INV/2026/001',
      cashierId: 'u-1',
      cashierName: 'Budi Kasir',
      items: [],
      subtotal: 50000,
      discountAmount: 0,
      taxPercent: 11,
      taxAmount: 5500,
      grandTotal: 55500,
      payment: { method: 'cash', amountPaid: 60000, change: 4500 },
      syncStatus: 'synced',
      createdAt: '2026-10-20T12:15:00',
    },
    {
      id: 'tx-2',
      invoiceNo: 'INV/2026/002',
      cashierId: 'u-1',
      cashierName: 'Budi Kasir',
      items: [],
      subtotal: 75000,
      discountAmount: 0,
      taxPercent: 11,
      taxAmount: 8250,
      grandTotal: 83250,
      payment: { method: 'qris', amountPaid: 83250, change: 0 },
      syncStatus: 'synced',
      createdAt: '2026-10-20T12:45:00',
    },
    {
      id: 'tx-3',
      invoiceNo: 'INV/2026/003',
      cashierId: 'u-1',
      cashierName: 'Budi Kasir',
      items: [],
      subtotal: 100000,
      discountAmount: 0,
      taxPercent: 11,
      taxAmount: 11000,
      grandTotal: 111000,
      payment: { method: 'ewallet', amountPaid: 111000, change: 0 },
      syncStatus: 'synced',
      createdAt: '2026-10-20T19:30:00',
    },
  ];

  const result = analyzeHourlyTraffic(sampleTransactions, 8, 22);
  assert.equal(result.busiestHour, '12:00');
  assert.ok(result.recommendations.length >= 2);
});

test('parseSearchboxInput: rule 1 detects alphabet starting with MBR as member scan', () => {
  const res1 = parseSearchboxInput('MBR-001');
  assert.equal(res1.type, 'MEMBER');
  assert.equal(res1.query, 'MBR-001');

  const res2 = parseSearchboxInput('mbr081234567890');
  assert.equal(res2.type, 'MEMBER');

  const res3 = parseSearchboxInput('MBR_VIP_PLATINUM');
  assert.equal(res3.type, 'MEMBER');
});

test('parseSearchboxInput: rule 2 detects full digits > 19 digits as barcode', () => {
  // 20-digit barcode
  const longBarcode = '89910021012345678901';
  assert.equal(longBarcode.length, 20);
  const res = parseSearchboxInput(longBarcode);
  assert.equal(res.type, 'BARCODE');
  assert.equal(res.query, longBarcode);
});

test('parseSearchboxInput: rule 3 detects digits < 10 as product ID in database', () => {
  const shortId1 = '1';
  assert.equal(parseSearchboxInput(shortId1).type, 'PRODUCT_ID');
  assert.equal(parseSearchboxInput(shortId1).query, '1');

  const shortId2 = '101';
  assert.equal(parseSearchboxInput(shortId2).type, 'PRODUCT_ID');

  const shortId9 = '123456789'; // 9 digits
  assert.equal(parseSearchboxInput(shortId9).type, 'PRODUCT_ID');
});

test('parseSearchboxInput: standard 13-digit barcode is recognized as barcode', () => {
  const ean13 = '8991234567890';
  assert.equal(parseSearchboxInput(ean13).type, 'BARCODE');
});

test('parseSearchboxInput: regular text is recognized as product name search', () => {
  assert.equal(parseSearchboxInput('Minyak Goreng').type, 'PRODUCT_NAME');
  assert.equal(parseSearchboxInput('indomie').type, 'PRODUCT_NAME');
});

test('sanitizeNumericInput strips all non-digit characters', () => {
  assert.equal(sanitizeNumericInput('123abc456'), '123456');
  assert.equal(sanitizeNumericInput('Rp 50.000'), '50000');
  assert.equal(sanitizeNumericInput('0812-3456-7890'), '081234567890');
  assert.equal(sanitizeNumericInput('text only'), '');
});

