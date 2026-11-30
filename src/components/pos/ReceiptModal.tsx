import React, { useState, useEffect } from 'react';
import { Printer, Share2, MessageCircle, Send, CheckCircle2, X } from 'lucide-react';
import { Transaction } from '../../types/index.ts';
import { formatRupiah } from '../../utils/posCalculations.ts';

interface Props {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ReceiptModal: React.FC<Props> = ({ transaction, isOpen, onClose }) => {
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>('80mm');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !transaction) return null;

  const txDate = new Date(transaction.createdAt).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const generateReceiptText = () => {
    let text = `*NUSANTARA SWALAYAN ENTERPRISE*\n`;
    text += `Jl. Merdeka Raya No. 88, Jakarta Pusat\n`;
    text += `Telp/WA: (021) 555-8899\n`;
    text += `--------------------------------\n`;
    text += `No. Faktur : ${transaction.invoiceNo}\n`;
    text += `Waktu      : ${txDate}\n`;
    text += `Kasir      : ${transaction.cashierName}\n`;
    if (transaction.memberName) {
      text += `Member     : ${transaction.memberName} (${transaction.memberTier})\n`;
    }
    text += `--------------------------------\n`;

    transaction.items.forEach((item) => {
      const price = item.customPrice ?? item.product.sellingPrice;
      text += `${item.product.name}\n`;
      text += `  ${item.quantity} x ${formatRupiah(price)} = ${formatRupiah(item.subtotal)}\n`;
    });

    text += `--------------------------------\n`;
    text += `Subtotal   : ${formatRupiah(transaction.subtotal)}\n`;
    if (transaction.discountAmount > 0) {
      text += `Diskon     : -${formatRupiah(transaction.discountAmount)}\n`;
    }
    text += `PPN (${transaction.taxPercent}%)  : ${formatRupiah(transaction.taxAmount)}\n`;
    text += `*TOTAL      : ${formatRupiah(transaction.grandTotal)}*\n`;
    text += `Pembayaran : ${transaction.payment.method.toUpperCase()} ${transaction.payment.provider ? `(${transaction.payment.provider})` : ''}\n`;
    text += `Bayar      : ${formatRupiah(transaction.payment.amountPaid)}\n`;
    if (transaction.payment.change > 0) {
      text += `Kembali    : ${formatRupiah(transaction.payment.change)}\n`;
    }
    text += `--------------------------------\n`;
    text += `Poin Didapat : +${Math.floor(transaction.grandTotal / 10000)} Poin\n`;
    text += `Terima kasih telah berbelanja di\nNusantara Swalayan!\n`;
    text += `Barang yang dibeli tidak dapat ditukar kecuali ada perjanjian.`;
    return text;
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(generateReceiptText());
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  const handleShareTelegram = () => {
    const text = encodeURIComponent(generateReceiptText());
    window.open(`https://t.me/share/url?url=&text=${text}`, '_blank');
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(generateReceiptText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 overflow-y-auto animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden my-auto">
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
              <Printer className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-bold text-white text-base">Struk Transaksi Penjualan</h3>
              <p className="text-xs text-slate-400 font-mono">{transaction.invoiceNo}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-slate-950 p-0.5 rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setPaperWidth('58mm')}
                className={`px-2 py-1 rounded-md font-medium transition ${
                  paperWidth === '58mm' ? 'bg-emerald-600 text-white' : 'text-slate-400'
                }`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => setPaperWidth('80mm')}
                className={`px-2 py-1 rounded-md font-medium transition ${
                  paperWidth === '80mm' ? 'bg-emerald-600 text-white' : 'text-slate-400'
                }`}
              >
                80mm
              </button>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Thermal Preview Canvas (Realistic POS Print Look) */}
        <div className="p-6 bg-slate-950 flex justify-center max-h-[60vh] overflow-y-auto">
          <div
            id="thermal-receipt-printable"
            className={`bg-white text-slate-900 font-mono text-[11px] leading-relaxed p-4 rounded-md shadow-lg border border-slate-300 ${
              paperWidth === '58mm' ? 'w-[230px]' : 'w-[320px]'
            }`}
          >
            {/* Header */}
            <div className="text-center pb-2 border-b border-dashed border-slate-400">
              <h4 className="font-extrabold text-sm tracking-wider uppercase">NUSANTARA SWALAYAN</h4>
              <p className="text-[10px] text-slate-600">SUPERMARKET & GROSIR MODERN</p>
              <p className="text-[10px] text-slate-500">Jl. Merdeka Raya No. 88, Jakarta</p>
              <p className="text-[10px] text-slate-500">NPWP/PPN: 01.234.567.8-012.000</p>
            </div>

            {/* Meta */}
            <div className="py-2 text-[10px] border-b border-dashed border-slate-400 space-y-0.5">
              <div className="flex justify-between">
                <span>Faktur:</span>
                <span className="font-bold">{transaction.invoiceNo}</span>
              </div>
              <div className="flex justify-between">
                <span>Waktu:</span>
                <span>{txDate}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir:</span>
                <span>{transaction.cashierName}</span>
              </div>
              {transaction.memberName && (
                <div className="flex justify-between text-emerald-800 font-semibold">
                  <span>Member:</span>
                  <span>{transaction.memberName} ({transaction.memberTier})</span>
                </div>
              )}
            </div>

            {/* Items */}
            <div className="py-2 space-y-1.5 border-b border-dashed border-slate-400">
              {transaction.items.map((item, idx) => (
                <div key={idx} className="text-[10px]">
                  <div className="font-semibold text-slate-800 truncate">{item.product.name}</div>
                  <div className="flex justify-between text-slate-600">
                    <span>
                      {item.quantity} x {formatRupiah(item.customPrice ?? item.product.sellingPrice)}
                    </span>
                    <span className="font-bold text-slate-900">{formatRupiah(item.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="py-2 border-b border-dashed border-slate-400 space-y-1 text-[10px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupiah(transaction.subtotal)}</span>
              </div>
              {transaction.discountAmount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Diskon Penjualan</span>
                  <span>-{formatRupiah(transaction.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>PPN {transaction.taxPercent}%</span>
                <span>{formatRupiah(transaction.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-xs font-extrabold border-t border-slate-300 pt-1 text-slate-900">
                <span>TOTAL AKHIR</span>
                <span>{formatRupiah(transaction.grandTotal)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="capitalize">Metode: {transaction.payment.method}</span>
                <span>{formatRupiah(transaction.payment.amountPaid)}</span>
              </div>
              {transaction.payment.change > 0 && (
                <div className="flex justify-between font-bold">
                  <span>Kembalian</span>
                  <span>{formatRupiah(transaction.payment.change)}</span>
                </div>
              )}
            </div>

            {/* Loyalty points info */}
            <div className="py-2 text-center text-[10px] bg-slate-100 rounded my-1 border border-slate-200">
              <span className="font-bold text-emerald-700">
                + {Math.floor(transaction.grandTotal / 10000)} Poin Loyalitas Nusantara
              </span>
              <p className="text-[9px] text-slate-500">Tukarkan poin belanja dengan voucher hemat</p>
            </div>

            {/* Footer */}
            <div className="text-center pt-2 text-[9px] text-slate-500 space-y-0.5">
              <p className="font-bold">*** TERIMA KASIH TELAH BERBELANJA ***</p>
              <p>Barang yang sudah dibeli tidak dapat ditukar</p>
              <p>Layanan Pengaduan: 0812-3456-7890</p>
              <div className="pt-2 flex justify-center">
                <div className="border border-slate-400 px-3 py-1 font-mono tracking-widest text-[9px]">
                  * {transaction.invoiceNo} *
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Direct Action triggers: Print, WhatsApp, Telegram, Copy */}
        <div className="p-5 bg-slate-800 border-t border-slate-700 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition shadow-lg shadow-emerald-600/20"
            >
              <Printer className="w-4 h-4" />
              Cetak Thermal POS
            </button>
            <button
              onClick={handleShareWhatsApp}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-500 text-white font-semibold text-sm transition shadow-lg shadow-green-600/20"
            >
              <MessageCircle className="w-4 h-4" />
              Kirim ke WhatsApp
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleShareTelegram}
              className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 font-medium text-xs transition"
            >
              <Send className="w-3.5 h-3.5" />
              Kirim ke Telegram
            </button>
            <button
              onClick={handleCopyText}
              className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-700/60 hover:bg-slate-700 text-slate-300 font-medium text-xs transition"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Tersalin!
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  Salin Teks Struk
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
