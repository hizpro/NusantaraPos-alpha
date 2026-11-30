import React from 'react';
import { Keyboard, X, Zap } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const shortcuts = [
    { key: 'F1', desc: 'Buka Panduan Pintasan Keyboard (Cheat Sheet)', category: 'Bantuan' },
    { key: 'F2', desc: 'Fokus ke Pencarian / Input Barcode Scanner', category: 'Navigasi' },
    { key: 'F3', desc: 'Cari & Masukkan No. Telepon Member / Loyalitas', category: 'Transaksi' },
    { key: 'F4', desc: 'Buka Dialog Pembayaran (Bayar Cepat / Quick Pay)', category: 'Transaksi' },
    { key: 'F8', desc: 'Beri Diskon Manual / Kupon Promo', category: 'Transaksi' },
    { key: 'F9', desc: 'Tahan Keranjang (Hold Bill) / Panggil Keranjang Tertunda', category: 'Transaksi' },
    { key: 'F10', desc: 'Buka Pembayaran QRIS Instan Dinamis', category: 'Pembayaran' },
    { key: 'ESC', desc: 'Batalkan Operasi / Tutup Modal / Kosongkan Pilihan', category: 'Navigasi' },
    { key: 'Enter', desc: 'Submit Barcode Scanner / Konfirmasi Nilai Pembayaran', category: 'Input' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-800/80 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-lg">Pintasan Keyboard Kasir (Keyboard-Driven POS)</h3>
              <p className="text-xs text-slate-400">Ergonomis untuk kasir profesional dan navigasi tanpa mouse</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-3">
          <div className="flex items-center gap-2 p-3 bg-emerald-950/40 border border-emerald-800/50 rounded-xl text-xs text-emerald-300">
            <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Tip Kasir: Gunakan barcode scanner USB/Bluetooth yang diatur mengirimkan akhiran <strong>Enter [CR]</strong> untuk pemindaian instan otomatis!
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 pt-2">
            {shortcuts.map((sc, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/60 rounded-xl transition"
              >
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 bg-slate-700 border border-slate-600 rounded-md font-mono text-sm font-bold text-emerald-400 shadow-xs">
                    {sc.key}
                  </span>
                  <span className="text-sm text-slate-200">{sc.desc}</span>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700/50 text-slate-400 border border-slate-600/50">
                  {sc.category}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-800/50 border-t border-slate-700/80 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm rounded-xl transition"
          >
            Mengerti (ESC)
          </button>
        </div>
      </div>
    </div>
  );
};
