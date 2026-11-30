import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, CheckCircle2, ShieldCheck, X, RefreshCw, Smartphone } from 'lucide-react';
import { formatRupiah } from '../../utils/posCalculations.ts';
import { playSuccessChime } from '../../utils/audioBeep.ts';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  grandTotal: number;
  invoiceNo: string;
  onPaymentSuccess: (details: { provider: string; referenceNumber: string }) => void;
}

export const QRISPaymentModal: React.FC<Props> = ({
  isOpen,
  onClose,
  grandTotal,
  invoiceNo,
  onPaymentSuccess,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [countdown, setCountdown] = useState<number>(300); // 5 minutes
  const [isSimulating, setIsSimulating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    // Reset countdown
    setCountdown(300);

    // Generate dynamic QRIS string compliant with EMVCo format simulator
    const qrisPayload = `00020101021226680016ID.CO.QRIS.WWW01189360099900000000010215SWALAYAN${invoiceNo}520454115303360540${grandTotal}5802ID5919NUSANTARA SWALAYAN6007JAKARTA6304`;

    QRCode.toDataURL(qrisPayload, {
      width: 260,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('QR Gen error:', err));

    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, grandTotal, invoiceNo]);

  if (!isOpen) return null;

  const minutes = Math.floor(countdown / 60);
  const seconds = countdown % 60;
  const timeFormatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  const handleSimulatePayment = (app: string) => {
    setIsSimulating(true);
    setTimeout(() => {
      playSuccessChime();
      setIsSimulating(false);
      onPaymentSuccess({
        provider: `QRIS (${app})`,
        referenceNumber: `QRIS-${Date.now().toString().slice(-8)}`,
      });
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-red-950/40 border-b border-red-900/40 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-red-600 text-white rounded-lg font-bold text-xs tracking-wider">
              QRIS
            </div>
            <div>
              <h3 className="font-bold text-white text-base">QRIS Standar Pembayaran Nasional</h3>
              <p className="text-xs text-red-300">Nusantara Swalayan Enterprise</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 text-center space-y-4">
          <div className="space-y-1">
            <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Total Tagihan</span>
            <div className="text-3xl font-extrabold text-emerald-400 font-mono">
              {formatRupiah(grandTotal)}
            </div>
            <p className="text-xs text-slate-400 font-mono">Ref: {invoiceNo}</p>
          </div>

          {/* QR Box with Indonesian QRIS Banner */}
          <div className="bg-white p-4 rounded-2xl shadow-inner max-w-[280px] mx-auto border-4 border-red-600">
            <div className="flex items-center justify-between border-b pb-1 mb-2">
              <span className="font-extrabold text-red-600 text-sm tracking-widest">QRIS</span>
              <span className="text-[9px] font-bold text-slate-700">PEMBAYARAN DIGITAL</span>
            </div>

            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QRIS Code" className="w-full h-auto mx-auto" />
            ) : (
              <div className="w-[240px] h-[240px] flex items-center justify-center bg-slate-100 rounded-lg">
                <RefreshCw className="w-8 h-8 text-slate-400 animate-spin" />
              </div>
            )}

            <div className="pt-2 border-t mt-2 flex items-center justify-center gap-1.5 text-[10px] text-slate-600 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              GPN • BI Terlisensi
            </div>
          </div>

          {/* Timer */}
          <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
            <span>Masa berlaku QR:</span>
            <span className="font-mono font-bold px-2 py-0.5 bg-slate-800 rounded text-amber-400 border border-slate-700">
              {timeFormatted}
            </span>
          </div>

          {/* Simulator Quick Action Buttons for cashier */}
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <p className="text-xs text-slate-400">Simulasi Webhook / Pembayaran Pelanggan:</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={isSimulating}
                onClick={() => handleSimulatePayment('BCA Mobile')}
                className="py-2 px-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 text-xs font-semibold transition"
              >
                BCA Mobile
              </button>
              <button
                type="button"
                disabled={isSimulating}
                onClick={() => handleSimulatePayment('GoPay')}
                className="py-2 px-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition"
              >
                GoPay
              </button>
              <button
                type="button"
                disabled={isSimulating}
                onClick={() => handleSimulatePayment('ShopeePay')}
                className="py-2 px-2 rounded-lg bg-orange-600/20 hover:bg-orange-600/30 text-orange-300 border border-orange-500/30 text-xs font-semibold transition"
              >
                ShopeePay
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-800/80 border-t border-slate-700 flex justify-between items-center text-xs text-slate-400">
          <span>Menunggu pelanggan memindai...</span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-medium"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
};
