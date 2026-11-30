import type { CartItem, HourlyTrafficData, MemberTier, Transaction } from '../types/index.ts';

/**
 * Pure calculation utilities for Nusantara Swalayan POS & Analytics.
 * Decoupled from UI components for unit testing with node:test.
 */

export interface CartCalculationResult {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
  totalItemsCount: number;
}

export type SearchboxIntentType = 'BARCODE' | 'MEMBER' | 'PRODUCT_ID' | 'PRODUCT_NAME';

export interface SearchboxParsedResult {
  type: SearchboxIntentType;
  query: string;
  raw: string;
  explanation: string;
}

/**
 * Aturan input Searchbox Nusantara Swalayan:
 * 1. Jika ada alphabet dengan awalan MBR -> dianggap scan member (misal: MBR-001, MBR081234567890)
 * 2. Jika full angka diatas 19 digit -> dianggap mencari kode barcode
 * 3. Jika digit angka kurang dari 10 -> dianggap mencari idbarang (berbeda dengan barcode)
 * 4. Selain itu -> dianggap mencari nama barang
 */
export function parseSearchboxInput(rawInput: string): SearchboxParsedResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      type: 'PRODUCT_NAME',
      query: '',
      raw: rawInput,
      explanation: 'Input kosong',
    };
  }

  // Aturan 1: Awalan MBR (case-insensitive)
  if (/^MBR/i.test(trimmed)) {
    return {
      type: 'MEMBER',
      query: trimmed,
      raw: rawInput,
      explanation: 'Terdeteksi kode/kartu member (Awalan MBR)',
    };
  }

  // Cek apakah full angka (hanya digit 0-9 tanpa huruf atau simbol)
  const isFullDigits = /^\d+$/.test(trimmed);

  if (isFullDigits) {
    // Aturan 2: Full angka di atas 19 digit -> Kode barcode
    if (trimmed.length > 19) {
      return {
        type: 'BARCODE',
        query: trimmed,
        raw: rawInput,
        explanation: 'Terdeteksi kode barcode fisik (> 19 digit angka)',
      };
    }

    // Aturan 3: Digit angka kurang dari 10 -> ID Barang di database
    if (trimmed.length < 10) {
      return {
        type: 'PRODUCT_ID',
        query: trimmed,
        raw: rawInput,
        explanation: 'Terdeteksi ID barang database (< 10 digit angka)',
      };
    }

    // Barcode standar industri (antara 10 s/d 19 digit, misal EAN-13 13 digit)
    return {
      type: 'BARCODE',
      query: trimmed,
      raw: rawInput,
      explanation: 'Terdeteksi kode barcode barang standar',
    };
  }

  // Aturan 4: Teks / Pencarian nama barang
  return {
    type: 'PRODUCT_NAME',
    query: trimmed,
    raw: rawInput,
    explanation: 'Pencarian nama produk / deskripsi',
  };
}

/**
 * Filter sedari awal aturan input angka: menolak semua karakter selain angka (0-9).
 */
export function sanitizeNumericInput(value: string): string {
  return value.replace(/[^0-9]/g, '');
}


export function calculateCartTotals(
  items: CartItem[],
  manualDiscountPercent: number = 0,
  taxRatePercent: number = 11 // Default Indonesian PPN 11%
): CartCalculationResult {
  const subtotal = items.reduce((acc, item) => {
    const itemEffectivePrice = item.customPrice ?? item.product.sellingPrice;
    const itemDiscount = (itemEffectivePrice * (item.discountPercent || 0)) / 100;
    const lineTotal = (itemEffectivePrice - itemDiscount) * item.quantity;
    return acc + lineTotal;
  }, 0);

  const totalItemsCount = items.reduce((acc, item) => acc + item.quantity, 0);

  // Overall order discount
  const discountAmount = Math.round((subtotal * manualDiscountPercent) / 100);
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  
  // Tax calculation (PPN)
  const taxAmount = Math.round((taxableAmount * taxRatePercent) / 100);
  const grandTotal = taxableAmount + taxAmount;

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    grandTotal,
    totalItemsCount,
  };
}

export function calculateChange(amountPaid: number, grandTotal: number): number {
  if (amountPaid < grandTotal) return 0;
  return amountPaid - grandTotal;
}

export function calculateLoyaltyPoints(grandTotal: number): number {
  // 1 poin per Rp 10.000 pembelanjaan
  if (grandTotal <= 0) return 0;
  return Math.floor(grandTotal / 10000);
}

export function getTierDiscount(tier?: MemberTier): number {
  switch (tier) {
    case 'Platinum':
      return 5; // 5% discount
    case 'Gold':
      return 3; // 3% discount
    case 'Silver':
      return 1; // 1% discount
    default:
      return 0;
  }
}

export type ExpiryAlertLevel = 'expired' | 'critical' | 'warning' | 'safe';

export interface ExpiryStatus {
  level: ExpiryAlertLevel;
  daysRemaining: number;
  label: string;
}

export function checkExpiryStatus(expiryDateStr: string, currentDate: Date = new Date()): ExpiryStatus {
  const target = new Date(expiryDateStr);
  const today = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
  const expiry = new Date(target.getFullYear(), target.getMonth(), target.getDate());

  const diffTime = expiry.getTime() - today.getTime();
  const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (daysRemaining < 0) {
    return {
      level: 'expired',
      daysRemaining,
      label: `Kedaluwarsa (${Math.abs(daysRemaining)} hari lalu)`,
    };
  }

  if (daysRemaining <= 7) {
    return {
      level: 'critical',
      daysRemaining,
      label: `Kritis: Sisa ${daysRemaining} hari`,
    };
  }

  if (daysRemaining <= 30) {
    return {
      level: 'warning',
      daysRemaining,
      label: `Perhatian: Sisa ${daysRemaining} hari`,
    };
  }

  return {
    level: 'safe',
    daysRemaining,
    label: `Aman (${daysRemaining} hari)`,
  };
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export interface HourlyAnalysisResult {
  hourlyData: HourlyTrafficData[];
  busiestHour: string;
  quietestHour: string;
  recommendations: string[];
}

export function analyzeHourlyTraffic(
  transactions: Transaction[],
  storeOpenHour: number = 8,
  storeCloseHour: number = 22
): HourlyAnalysisResult {
  const countsByHour: { [hour: number]: { count: number; omzet: number } } = {};

  for (let h = storeOpenHour; h <= storeCloseHour; h++) {
    countsByHour[h] = { count: 0, omzet: 0 };
  }

  transactions.forEach((tx) => {
    const d = new Date(tx.createdAt);
    const hour = d.getHours();
    if (countsByHour[hour]) {
      countsByHour[hour].count += 1;
      countsByHour[hour].omzet += tx.grandTotal;
    }
  });

  const hoursArray = Object.keys(countsByHour).map(Number);
  const totalTx = hoursArray.reduce((acc, h) => acc + countsByHour[h].count, 0);
  const avgTxPerHour = totalTx > 0 ? totalTx / hoursArray.length : 0;

  let maxCount = -1;
  let busiestHour = `${storeOpenHour.toString().padStart(2, '0')}:00`;
  let minCount = Infinity;
  let quietestHour = `${storeOpenHour.toString().padStart(2, '0')}:00`;

  const hourlyData: HourlyTrafficData[] = hoursArray.map((h) => {
    const c = countsByHour[h].count;
    const hourStr = `${h.toString().padStart(2, '0')}:00`;

    if (c > maxCount) {
      maxCount = c;
      busiestHour = hourStr;
    }
    if (c < minCount) {
      minCount = c;
      quietestHour = hourStr;
    }

    const isPeak = avgTxPerHour > 0 && c >= avgTxPerHour * 1.3 && c >= 2;
    const isQuiet = avgTxPerHour > 0 && c <= avgTxPerHour * 0.6;

    return {
      hour: hourStr,
      transactionsCount: c,
      totalOmzet: countsByHour[h].omzet,
      isPeak,
      isQuiet,
    };
  });

  const recommendations: string[] = [];
  if (maxCount > 0) {
    recommendations.push(
      `Jam Sibuk: Sekitar pukul ${busiestHour}. Buka kasir tambahan dan tempatkan personel bantuan packing.`
    );
  }
  if (minCount >= 0) {
    recommendations.push(
      `Jam Sepi: Sekitar pukul ${quietestHour}. Efektif untuk restock rak pajang, stock opname kilat, atau flash sale happy hour.`
    );
  }
  recommendations.push(
    `Otomatisasi Laporan: Seluruh transaksi tersinkron real-time untuk audit pajak dan akuntabilitas kasir.`
  );

  return {
    hourlyData,
    busiestHour,
    quietestHour,
    recommendations,
  };
}
