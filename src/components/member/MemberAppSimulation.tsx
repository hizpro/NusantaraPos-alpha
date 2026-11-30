import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Smartphone,
  Bell,
  Award,
  Tag,
  Clock,
  Sparkles,
  ShoppingBag,
  Gift,
  ChevronRight,
  Receipt,
  CheckCircle2,
  X,
  CreditCard,
  QrCode,
  Flame,
} from 'lucide-react';
import { Member, MemberNotification, PreorderItem, Product, Transaction } from '../../types/index.ts';
import { db } from '../../db/offlineStorage.ts';
import { formatRupiah } from '../../utils/posCalculations.ts';
import { playSuccessChime } from '../../utils/audioBeep.ts';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const MemberAppSimulation: React.FC<Props> = ({ isOpen, onClose }) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [activeMember, setActiveMember] = useState<Member | null>(null);
  const [activeTab, setActiveTab] = useState<'home' | 'promos' | 'preorder' | 'history'>('home');
  const [notifications, setNotifications] = useState<MemberNotification[]>([]);
  const [memberQrUrl, setMemberQrUrl] = useState<string>('');
  const [preorders, setPreorders] = useState<PreorderItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [memberTransactions, setMemberTransactions] = useState<Transaction[]>([]);

  // Selected e-receipt details modal inside phone
  const [selectedReceipt, setSelectedReceipt] = useState<Transaction | null>(null);

  const loadData = () => {
    const mems = db.getMembers();
    setMembers(mems);

    const currentMem = activeMember
      ? mems.find((m) => m.id === activeMember.id) || mems[0]
      : mems[0];
    setActiveMember(currentMem);

    if (currentMem) {
      setNotifications(db.getNotifications(currentMem.id));
      const allTx = db.getTransactions();
      setMemberTransactions(allTx.filter((t) => t.memberId === currentMem.id));

      // Generate member barcode/QR
      QRCode.toDataURL(currentMem.phone, { width: 140, margin: 1 })
        .then((url) => setMemberQrUrl(url))
        .catch((e) => console.error(e));
    }

    setPreorders(db.getPreorders());
    setProducts(db.getProducts());
  };

  useEffect(() => {
    loadData();
    const unsub = db.subscribe(loadData);
    return () => unsub();
  }, [activeMember?.id]);

  if (!isOpen) return null;

  const exclusivePreorderProducts = products.filter((p) => p.isExclusivePreorder);

  const handleOrderPreorder = (product: Product) => {
    if (!activeMember) return;
    const dp = Math.round(product.sellingPrice * 0.3); // 30% Down payment
    const newPreorder: PreorderItem = {
      id: `po-${Date.now()}`,
      orderNumber: `PRE-${Date.now().toString().slice(-6)}`,
      customerName: activeMember.name,
      customerPhone: activeMember.phone,
      productId: product.id,
      productName: product.name,
      quantity: 1,
      totalPrice: product.sellingPrice,
      downPayment: dp,
      status: 'Dipesan',
      orderDate: new Date().toISOString().split('T')[0],
      estimatedArrival: product.preorderEstimateDate || '2026-11-20',
      notes: `Pesanan melalui aplikasi loyalitas member (${activeMember.tier})`,
    };

    db.savePreorder(newPreorder);
    db.addMemberNotification({
      id: `notif-${Date.now()}`,
      memberId: activeMember.id,
      title: 'Pre-order Eksklusif Berhasil Didaftarkan',
      message: `Pesanan "${product.name}" telah diterima. Silakan selesaikan DP di kasir swalayan.`,
      timestamp: new Date().toISOString(),
      type: 'preorder',
      read: false,
    });

    playSuccessChime();
    alert(`Pre-order "${product.name}" berhasil dibuat! Cek tab Preorder di aplikasi.`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-fadeIn">
      {/* Container with backdrop and phone wrapper */}
      <div className="relative flex flex-col items-center">
        {/* Switch member picker bar above phone */}
        <div className="mb-3 flex items-center gap-2 bg-slate-900 border border-slate-700 px-4 py-2 rounded-xl text-xs text-slate-300 shadow-xl">
          <span className="text-slate-400 font-semibold">Simulasi HP Member:</span>
          <select
            value={activeMember?.id || ''}
            onChange={(e) => {
              const m = members.find((mem) => mem.id === e.target.value);
              if (m) setActiveMember(m);
            }}
            className="bg-slate-800 text-white font-bold rounded-lg px-2 py-1 border border-slate-600 focus:outline-hidden"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.tier} - {m.points} Poin)
              </option>
            ))}
          </select>
          <button
            onClick={onClose}
            className="ml-2 text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Realistic Smartphone Mockup Frame (380px x 740px) */}
        <div className="w-[360px] h-[680px] bg-slate-950 rounded-[44px] border-[10px] border-slate-800 shadow-2xl flex flex-col overflow-hidden relative ring-1 ring-slate-700">
          {/* Dynamic Island / Speaker Notch */}
          <div className="h-6 bg-slate-950 flex items-center justify-between px-6 pt-2 shrink-0 z-20">
            <span className="text-[11px] font-bold text-white font-mono">09:41</span>
            <div className="w-20 h-4 bg-slate-900 rounded-full border border-slate-800" />
            <div className="flex items-center gap-1 text-[10px] text-white">
              <span>5G</span>
              <span className="w-4 h-2 border border-white rounded-xs bg-emerald-400" />
            </div>
          </div>

          {/* Real-time Push Notification Floating Banner if any unread */}
          {notifications.length > 0 && (
            <div className="mx-3 mt-2 p-2.5 rounded-2xl bg-slate-900/90 border border-indigo-500/50 shadow-lg flex items-start gap-2.5 z-20 backdrop-blur-md animate-bounce">
              <div className="p-1.5 rounded-xl bg-indigo-600 text-white shrink-0">
                <Bell className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0 text-[11px]">
                <span className="font-bold text-white block truncate">{notifications[0].title}</span>
                <p className="text-slate-300 text-[10px] line-clamp-1">{notifications[0].message}</p>
              </div>
            </div>
          )}

          {/* App Body Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
            {/* TAB: HOME */}
            {activeTab === 'home' && (
              <div className="space-y-4">
                {/* Member VIP Card */}
                <div className="p-4 rounded-3xl bg-gradient-to-tr from-indigo-900 via-indigo-700 to-amber-500 text-white shadow-xl relative overflow-hidden">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-indigo-200 font-bold">
                        Nusantara Member Card
                      </span>
                      <h4 className="font-extrabold text-base mt-0.5">{activeMember?.name}</h4>
                      <p className="text-[11px] text-indigo-200 font-mono">{activeMember?.phone}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-[10px] font-black border border-white/30 uppercase tracking-wider">
                      {activeMember?.tier} VIP
                    </span>
                  </div>

                  {/* QR Card for Cashier Scanner */}
                  <div className="mt-4 pt-3 border-t border-white/20 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-indigo-100">Saldo Poin Belanja</span>
                      <div className="text-2xl font-black font-mono tracking-tight text-yellow-300">
                        {activeMember?.points} <span className="text-xs font-normal text-white">Poin</span>
                      </div>
                      <span className="text-[10px] text-indigo-200">
                        Hemat {activeMember?.discountPercent}% setiap transaksi
                      </span>
                    </div>

                    {memberQrUrl && (
                      <div className="bg-white p-1 rounded-xl shadow-md">
                        <img src={memberQrUrl} alt="Member QR" className="w-14 h-14" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Promo Banner Slider */}
                <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-rose-600/20 text-rose-400">
                    <Flame className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-white">Diskon Spesial Member Nusantara</h5>
                    <p className="text-[10px] text-slate-400">
                      Tunjukkan QR member di kasir dan dapatkan diskon langsung hingga 5% + Poin reward!
                    </p>
                  </div>
                </div>

                {/* Exclusive Preorders Teaser */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-purple-400" /> Pre-order Produk Eksklusif
                    </span>
                    <button
                      onClick={() => setActiveTab('preorder')}
                      className="text-indigo-400 text-[10px] font-semibold"
                    >
                      Lihat Semua
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {exclusivePreorderProducts.slice(0, 2).map((p) => (
                      <div
                        key={p.id}
                        onClick={() => setActiveTab('preorder')}
                        className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700 transition"
                      >
                        <h6 className="font-bold text-[11px] text-white truncate">{p.name}</h6>
                        <span className="text-xs font-extrabold text-emerald-400 font-mono block mt-1">
                          {formatRupiah(p.sellingPrice)}
                        </span>
                        <span className="text-[9px] text-purple-300 bg-purple-500/20 px-1.5 py-0.5 rounded-md mt-1 inline-block">
                          Booking Preorder
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Digital Receipts */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-emerald-400" /> Riwayat Transaksi Digital
                    </span>
                    <button
                      onClick={() => setActiveTab('history')}
                      className="text-indigo-400 text-[10px] font-semibold"
                    >
                      Semua ({memberTransactions.length})
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {memberTransactions.slice(0, 3).map((tx) => (
                      <div
                        key={tx.id}
                        onClick={() => setSelectedReceipt(tx)}
                        className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between cursor-pointer hover:bg-slate-850 transition"
                      >
                        <div>
                          <span className="font-mono text-[10px] text-slate-400 block">{tx.invoiceNo}</span>
                          <span className="font-semibold text-xs text-white">
                            {formatRupiah(tx.grandTotal)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500 text-[10px]">
                          <span>{new Date(tx.createdAt).toLocaleDateString('id-ID')}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: PREORDER */}
            {activeTab === 'preorder' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Gift className="w-4 h-4 text-purple-400" />
                  <span>Katalog Pre-order Produk Eksklusif</span>
                </div>
                <p className="text-[10px] text-slate-400">
                  Pesan barang eksklusif & hampers import sebelum kehabisan. Bayar DP 30% di kasir!
                </p>

                <div className="space-y-2.5">
                  {exclusivePreorderProducts.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-2"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h5 className="font-bold text-xs text-white">{p.name}</h5>
                          <span className="text-sm font-extrabold text-emerald-400 font-mono">
                            {formatRupiah(p.sellingPrice)}
                          </span>
                        </div>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold">
                          DP {formatRupiah(Math.round(p.sellingPrice * 0.3))}
                        </span>
                      </div>

                      <div className="text-[10px] text-slate-400 flex items-center justify-between">
                        <span>Estimasi Tiba: {p.preorderEstimateDate || '20 Nov 2026'}</span>
                        <span className="text-slate-500">Kuota: {p.preorderQuota || 50} unit</span>
                      </div>

                      <button
                        onClick={() => handleOrderPreorder(p)}
                        className="w-full py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl shadow-md transition"
                      >
                        Pesan Sekarang (Booking Preorder)
                      </button>
                    </div>
                  ))}
                </div>

                {/* Active preorders status */}
                <div className="pt-2">
                  <h6 className="font-bold text-xs text-white mb-2">Status Pesanan Preorder Anda:</h6>
                  <div className="space-y-1.5">
                    {preorders
                      .filter((o) => o.customerPhone === activeMember?.phone)
                      .map((ord) => (
                        <div
                          key={ord.id}
                          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[10px] space-y-1"
                        >
                          <div className="flex justify-between font-semibold text-white">
                            <span>{ord.productName}</span>
                            <span className="text-purple-400 font-bold">{ord.status}</span>
                          </div>
                          <div className="flex justify-between text-slate-400">
                            <span>Ref: {ord.orderNumber}</span>
                            <span>DP: {formatRupiah(ord.downPayment)}</span>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: PROMOS & DISCOUNTS */}
            {activeTab === 'promos' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Tag className="w-4 h-4 text-emerald-400" />
                  <span>Katalog Promo & Diskon Produk</span>
                </div>
                <p className="text-[10px] text-slate-400">Harga promo hemat belanja di Nusantara Swalayan</p>

                <div className="space-y-2">
                  {products.slice(0, 6).map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <h6 className="font-bold text-white text-[11px] truncate">{p.name}</h6>
                        <span className="text-[10px] text-slate-400">{p.category}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono font-bold text-emerald-400 block">
                          {formatRupiah(p.sellingPrice)}
                        </span>
                        <span className="text-[9px] text-amber-400">
                          Diskon Member -{activeMember?.discountPercent}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: HISTORY & E-RECEIPTS */}
            {activeTab === 'history' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Receipt className="w-4 h-4 text-emerald-400" />
                  <span>Riwayat e-Receipt Belanja</span>
                </div>

                <div className="space-y-2">
                  {memberTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      onClick={() => setSelectedReceipt(tx)}
                      className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5 cursor-pointer hover:border-slate-700 transition"
                    >
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-mono text-slate-400 text-[10px]">{tx.invoiceNo}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 font-bold uppercase">
                          {tx.payment.method}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-white text-xs">{formatRupiah(tx.grandTotal)}</span>
                        <span className="text-[10px] text-slate-500">
                          {new Date(tx.createdAt).toLocaleDateString('id-ID')}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400">{tx.items.length} Macam Barang</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom App Navigation Bar */}
          <div className="h-14 bg-slate-900 border-t border-slate-800 flex items-center justify-around px-2 shrink-0 z-20">
            <button
              onClick={() => setActiveTab('home')}
              className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
                activeTab === 'home' ? 'text-indigo-400' : 'text-slate-400'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Beranda</span>
            </button>
            <button
              onClick={() => setActiveTab('promos')}
              className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
                activeTab === 'promos' ? 'text-indigo-400' : 'text-slate-400'
              }`}
            >
              <Tag className="w-4 h-4" />
              <span>Promo</span>
            </button>
            <button
              onClick={() => setActiveTab('preorder')}
              className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
                activeTab === 'preorder' ? 'text-indigo-400' : 'text-slate-400'
              }`}
            >
              <Gift className="w-4 h-4" />
              <span>Pre-order</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
                activeTab === 'history' ? 'text-indigo-400' : 'text-slate-400'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>e-Struk</span>
            </button>
          </div>

          {/* E-RECEIPT POPUP OVERLAY INSIDE PHONE */}
          {selectedReceipt && (
            <div className="absolute inset-0 bg-black/85 backdrop-blur-xs p-4 flex flex-col justify-center z-30 animate-fadeIn">
              <div className="bg-white text-slate-950 p-4 rounded-2xl font-mono text-[10px] space-y-2 shadow-2xl max-h-[85%] overflow-y-auto">
                <div className="flex justify-between items-center border-b pb-1">
                  <span className="font-extrabold text-xs">E-RECEIPT RESMI</span>
                  <button onClick={() => setSelectedReceipt(null)} className="font-bold text-sm">
                    &times;
                  </button>
                </div>
                <p className="font-bold">NUSANTARA SWALAYAN</p>
                <p>No: {selectedReceipt.invoiceNo}</p>
                <p>Waktu: {new Date(selectedReceipt.createdAt).toLocaleString('id-ID')}</p>
                <div className="border-t border-b border-dashed py-1 space-y-1">
                  {selectedReceipt.items.map((i, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span className="truncate pr-2">{i.product.name} x{i.quantity}</span>
                      <span>{formatRupiah(i.subtotal)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between font-bold text-xs pt-1">
                  <span>TOTAL AKHIR</span>
                  <span>{formatRupiah(selectedReceipt.grandTotal)}</span>
                </div>
                <p className="text-[9px] text-slate-600 text-center pt-2">
                  Terima kasih telah berbelanja sebagai Member Setia!
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
