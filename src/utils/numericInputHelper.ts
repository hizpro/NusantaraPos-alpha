/**
 * Helper utilitas validasi dan pemfilteran input angka sedari awal.
 * Memastikan tidak ada karakter alfabet atau non-angka yang dapat masuk ke input numerik.
 */
import React from 'react';

/**
 * Event handler onKeyDown untuk memblokir pengetikan karakter alfabet sedari awal.
 * Memblokir semua huruf a-z dan A-Z serta simbol yang tidak relevan.
 */
export function preventAlphabetKeyDown(
  e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  allowDecimal: boolean = false
): void {
  // Izinkan tombol navigasi dan kontrol
  const allowedControlKeys = [
    'Backspace',
    'Delete',
    'Tab',
    'Escape',
    'Enter',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'Home',
    'End',
  ];

  // Izinkan Ctrl/Cmd shortcuts (cth: Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+Z)
  if (e.ctrlKey || e.metaKey) {
    return;
  }

  if (allowedControlKeys.includes(e.key)) {
    return;
  }

  // Izinkan satu titik atau koma jika desimal diperbolehkan
  if (allowDecimal && (e.key === '.' || e.key === ',')) {
    const target = e.currentTarget as HTMLInputElement;
    if (target.value && (target.value.includes('.') || target.value.includes(','))) {
      e.preventDefault();
    }
    return;
  }

  // Blokir karakter alfabet sedari awal
  if (/^[a-zA-Z]$/.test(e.key)) {
    e.preventDefault();
    return;
  }

  // Blokir karakter non-angka lainnya
  if (!/^[0-9]$/.test(e.key)) {
    e.preventDefault();
  }
}

/**
 * Filter string agar hanya menyisakan digit angka (0-9).
 * Menghilangkan huruf alfabet dan simbol lainnya.
 */
export function filterOnlyDigits(value: string): string {
  if (!value) return '';
  return value.replace(/[a-zA-Z]/g, '').replace(/\D/g, '');
}

/**
 * Filter string untuk angka desimal (cth: persentase atau desimal timbangan).
 */
export function filterDecimal(value: string): string {
  if (!value) return '';
  const sanitized = value.replace(/[a-zA-Z]/g, '').replace(/[^0-9.]/g, '');
  const parts = sanitized.split('.');
  if (parts.length > 2) {
    return `${parts[0]}.${parts.slice(1).join('')}`;
  }
  return sanitized;
}

/**
 * Format timestamp untuk display di semua tabel (Standar ISO/WIB).
 */
export function formatTableTimestamp(isoString?: string): string {
  if (!isoString) {
    return new Date().toLocaleString('id-ID', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }) + ' WIB';
  }

  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString('id-ID', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }) + ' WIB';
  } catch {
    return isoString;
  }
}
