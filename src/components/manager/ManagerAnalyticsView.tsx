import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  BarChart3,
  DollarSign,
  Receipt,
  Users,
  Clock,
  Download,
  Printer,
  Calendar,
  AlertCircle,
  FileSpreadsheet,
  Award,
  Sparkles,
  ShieldCheck,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
} from 'lucide-react';
import { Transaction, Product, Member, HourlyTrafficData } from '../../types/index.ts';
import { db } from '../../db/offlineStorage.ts';
import {
  analyzeHourlyTraffic,
  formatRupiah,
} from '../../utils/posCalculations.ts';
import { formatTableTimestamp } from '../../utils/numericInputHelper.ts';

export const ManagerAnalyticsView: React.FC = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [activeTab, setActiveTab] = useState<'kpi' | 'pl' | 'traffic' | 'tax' | 'loyalty'>('kpi');

  // Operational Expenses for accurate Net Profit calculation
  const [operationalExpenses, setOperationalExpenses] = useState({
    salaries: 18500000,   // Gaji Kasir & Staff
    electricity: 4200000, // Listrik & AC Toko
    rentAndStore: 6000000,// Sewa & Maintenance
    supplies: 850000,     // Kertas Thermal & Plastik
  });

  const loadData = () => {
    setTransactions(db.getTransactions());
    setProducts(db.getProducts());
    setMembers(db.getMembers());
  };

  useEffect(() => {
    loadData();
    const unsub = db.subscribe(loadData);
    return () => unsub();
  }, []);

  // FINANCIAL AGGREGATIONS
  const totalGrossRevenue = transactions.reduce((acc, t) => acc + t.subtotal, 0);
  const totalDiscounts = transactions.reduce((acc, t) => acc + t.discountAmount, 0);
  const totalNetRevenue = transactions.reduce((acc, t) => acc + (t.subtotal - t.discountAmount), 0);
  const totalTaxCollected = transactions.reduce((acc, t) => acc + t.taxAmount, 0);
  const totalGrandRevenue = transactions.reduce((acc, t) => acc + t.grandTotal, 0);

  // Calculate HPP (Harga Pokok Penjualan / Cost of Goods Sold)
  const totalHPP = transactions.reduce((acc, t) => {
    const txCost = t.items.reduce((itemAcc, item) => {
      return itemAcc + (item.product.costPrice * item.quantity);
    }, 0);
    return acc + txCost;
  }, 0);

  // Profits
  const grossProfit = totalNetRevenue - totalHPP;
  const grossProfitMargin = totalNetRevenue > 0 ? ((grossProfit / totalNetRevenue) * 100).toFixed(1) : '0';

  const totalMonthlyExpenses = Object.values(operationalExpenses).reduce((a, b) => a + b, 0);
  // Estimate today's proportion of operational expenses (divided by 30 days)
  const dailyExpenses = Math.round(totalMonthlyExpenses / 30);
  const netProfitToday = grossProfit - dailyExpenses;
  const netProfitMargin = totalNetRevenue > 0 ? ((netProfitToday / totalNetRevenue) * 100).toFixed(1) : '0';

  // Average Basket Size
  const avgBasketSize = transactions.length > 0 ? Math.round(totalGrandRevenue / transactions.length) : 0;

  // Hourly Traffic Analysis
  const trafficAnalysis = analyzeHourlyTraffic(transactions, 8, 22);

  // Tax calculations (Indonesian Standard DJP)
  const taxRate = db.getTaxRate();
  const dppTotal = totalNetRevenue; // Dasar Pengenaan Pajak
  const ppnKeluaran = totalTaxCollected; // PPN Keluaran dari penjualan
  // PPN Masukan estimasi dari pembelian barang dari supplier PKP (11% of HPP)
  const ppnMasukan = Math.round(totalHPP * (taxRate / 100));
  const ppnKurangBayar = ppnKeluaran - ppnMasukan;

  // Member Loyalty Metrics
  const memberTransactions = transactions.filter((t) => t.memberId);
  const memberRevenue = memberTransactions.reduce((acc, t) => acc + t.grandTotal, 0);
  const memberRevenueShare = totalGrandRevenue > 0 ? ((memberRevenue / totalGrandRevenue) * 100).toFixed(1) : '0';
  const topMembers = [...members].sort((a, b) => b.totalSpend - a.totalSpend);

  // EXCEL / CSV EXPORT
  const handleExportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'LAPORAN TRANSAKSI PENJUALAN NUSANTARA SWALAYAN\n';
    csvContent += 'No Faktur,Tanggal,Kasir,Member,Subtotal,Diskon,PPN,Total Akhir,Metode Pembayaran,Status Sync\n';

    transactions.forEach((t) => {
      csvContent += `"${t.invoiceNo}","${t.createdAt}","${t.cashierName}","${t.memberName || '-'}","${t.subtotal}","${t.discountAmount}","${t.taxAmount}","${t.grandTotal}","${t.payment.method}","${t.syncStatus}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Laporan_Swalayan_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // PDF Print
  const handlePrintPDF = () => {
    window.print();
  };

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-80px)] overflow-hidden">
      {/* Top Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/20 text-indigo-400">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Dasbor Analitik & Laporan Keuangan Manajer</h2>
            <p className="text-xs text-slate-400">
              Laba rugi presisi, analisis jam-jam ramai & sepi, kepatuhan pajak DJP & retensi member
            </p>
          </div>
        </div>

        {/* Tab Selector & Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-950 p-1.5 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setActiveTab('kpi')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'kpi' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              📊 Ringkasan KPI
            </button>
            <button
              onClick={() => setActiveTab('pl')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'pl' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              💵 Laba Rugi
            </button>
            <button
              onClick={() => setActiveTab('traffic')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'traffic' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              ⏰ Jam Ramai & Sepi
            </button>
            <button
              onClick={() => setActiveTab('tax')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'tax' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              🏛️ Pajak PPN
            </button>
            <button
              onClick={() => setActiveTab('loyalty')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'loyalty' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              👑 Analisa Member
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleExportCSV}
              className="px-3 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Ekspor Excel (.csv)
            </button>
            <button
              onClick={handlePrintPDF}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 border border-slate-700 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak PDF
            </button>
          </div>
        </div>
      </div>

      {/* BODY CONTENT */}
      <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl overflow-y-auto p-6 shadow-xl space-y-6">
        {/* TAB 1: KPI OVERVIEW */}
        {activeTab === 'kpi' && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950 to-slate-900 border border-slate-800 shadow-md">
                <span className="text-xs font-semibold text-slate-400 block mb-1">Total Omzet Transaksi</span>
                <div className="text-2xl font-black text-white font-mono">{formatRupiah(totalGrandRevenue)}</div>
                <div className="flex items-center gap-1 text-[11px] text-emerald-400 mt-2">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{transactions.length} Transaksi Tercatat</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950 to-slate-900 border border-slate-800 shadow-md">
                <span className="text-xs font-semibold text-slate-400 block mb-1">Laba Kotor (Gross Profit)</span>
                <div className="text-2xl font-black text-emerald-400 font-mono">{formatRupiah(grossProfit)}</div>
                <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-2">
                  <span>Margin Kotor: <strong>{grossProfitMargin}%</strong></span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950 to-slate-900 border border-slate-800 shadow-md">
                <span className="text-xs font-semibold text-slate-400 block mb-1">Estimasi Laba Bersih Hari Ini</span>
                <div className="text-2xl font-black text-indigo-400 font-mono">{formatRupiah(netProfitToday)}</div>
                <div className="flex items-center gap-1 text-[11px] text-indigo-300 mt-2">
                  <span>Margin Bersih: <strong>{netProfitMargin}%</strong></span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950 to-slate-900 border border-slate-800 shadow-md">
                <span className="text-xs font-semibold text-slate-400 block mb-1">Rata-rata Keranjang (AOV)</span>
                <div className="text-2xl font-black text-amber-400 font-mono">{formatRupiah(avgBasketSize)}</div>
                <div className="flex items-center gap-1 text-[11px] text-amber-300 mt-2">
                  <span>Share Member: <strong>{memberRevenueShare}%</strong></span>
                </div>
              </div>
            </div>

            {/* Quick Chart & Highlights */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Traffic snapshot */}
              <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <h3 className="font-bold text-sm text-white">Ringkasan Jam Operasional Toko</h3>
                  </div>
                  <span className="text-xs text-slate-400 font-mono">08:00 - 22:00 WIB</span>
                </div>

                <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Jam Paling Sibuk (Peak Hour):</span>
                    <span className="font-bold text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-md">
                      Pukul {trafficAnalysis.busiestHour} WIB
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Jam Paling Lengang (Quiet Hour):</span>
                    <span className="font-bold text-sky-400 bg-sky-500/20 px-2 py-0.5 rounded-md">
                      Pukul {trafficAnalysis.quietestHour} WIB
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2">
                  {trafficAnalysis.recommendations.map((rec, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tax snapshot */}
              <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <h3 className="font-bold text-sm text-white">Status Pajak PPN ({taxRate}%)</h3>
                  </div>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-mono font-bold">
                    PKP AKTIF
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-slate-400">PPN Keluaran (Dipungut dari Pembeli):</span>
                    <span className="font-mono font-bold text-emerald-400">{formatRupiah(ppnKeluaran)}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-slate-400">PPN Masukan (Faktur dari Supplier):</span>
                    <span className="font-mono font-bold text-slate-300">{formatRupiah(ppnMasukan)}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-slate-200 font-semibold">PPN Kurang Bayar (Setor Kas Negara):</span>
                    <span className="font-mono font-black text-amber-400">{formatRupiah(Math.max(0, ppnKurangBayar))}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Real-Time Transaction Audit Table with Timestamp */}
            <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-400" />
                  <h4 className="font-bold text-white text-sm">Riwayat Transaksi Terakhir (Audit Timestamp)</h4>
                </div>
                <span className="text-xs text-slate-400 font-mono">Total {transactions.length} Transaksi</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-900 text-slate-400 border-b border-slate-800 uppercase font-semibold">
                    <tr>
                      <th className="p-3">No. Invoice</th>
                      <th className="p-3">Timestamp Transaksi</th>
                      <th className="p-3">Kasir</th>
                      <th className="p-3">Pelanggan / Member</th>
                      <th className="p-3">Metode</th>
                      <th className="p-3 text-right">Total Transaksi</th>
                      <th className="p-3 text-center">Status Cloud</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {transactions.slice(0, 10).map((t) => (
                      <tr key={t.id} className="hover:bg-slate-900/50">
                        <td className="p-3 font-mono font-bold text-emerald-400">{t.invoiceNo}</td>
                        <td className="p-3 font-mono text-slate-400 whitespace-nowrap">
                          {formatTableTimestamp(t.createdAt)}
                        </td>
                        <td className="p-3 text-slate-300">{t.cashierName}</td>
                        <td className="p-3 text-slate-300">
                          {t.memberName ? (
                            <span className="font-semibold text-purple-300">
                              {t.memberName} ({t.memberTier})
                            </span>
                          ) : (
                            <span className="text-slate-500">Non-Member</span>
                          )}
                        </td>
                        <td className="p-3 font-semibold uppercase text-slate-300">{t.payment.method}</td>
                        <td className="p-3 text-right font-mono font-bold text-white">
                          {formatRupiah(t.grandTotal)}
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              t.syncStatus === 'synced'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-amber-500/20 text-amber-400 animate-pulse'
                            }`}
                          >
                            {t.syncStatus === 'synced' ? 'Tersinkron' : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LAPORAN LABA RUGI AKURAT (P&L) */}
        {activeTab === 'pl' && (
          <div className="space-y-6 max-w-4xl mx-auto">
            <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 shadow-xl space-y-4">
              <div className="text-center pb-4 border-b border-slate-800">
                <h3 className="font-extrabold text-white text-base tracking-wide uppercase">
                  LAPORAN LABA RUGI KOMPREHENSIF (INCOME STATEMENT)
                </h3>
                <p className="text-xs text-slate-400 mt-1">NUSANTARA SWALAYAN ENTERPRISE • PERIODE BERJALAN</p>
              </div>

              {/* P&L Statement Rows */}
              <div className="space-y-2 text-xs font-mono">
                {/* 1. Pendapatan */}
                <div className="flex justify-between py-1 text-slate-300 font-semibold">
                  <span>PENDAPATAN PENJUALAN KOTOR (GROSS SALES)</span>
                  <span>{formatRupiah(totalGrossRevenue)}</span>
                </div>
                <div className="flex justify-between py-1 text-rose-400 pl-4">
                  <span>Potongan Penjualan & Diskon Member</span>
                  <span>({formatRupiah(totalDiscounts)})</span>
                </div>
                <div className="flex justify-between py-1 text-white font-bold border-t border-slate-800 pt-2">
                  <span>PENDAPATAN BERSIH (NET SALES)</span>
                  <span>{formatRupiah(totalNetRevenue)}</span>
                </div>

                {/* 2. HPP */}
                <div className="flex justify-between py-1 text-rose-300 pl-4 pt-2">
                  <span>HARGA POKOK PENJUALAN (HPP / COGS)</span>
                  <span>({formatRupiah(totalHPP)})</span>
                </div>
                <div className="flex justify-between py-2 text-emerald-400 font-extrabold border-t border-b border-slate-800 text-sm">
                  <span>LABA KOTOR (GROSS PROFIT)</span>
                  <span>{formatRupiah(grossProfit)}</span>
                </div>

                {/* 3. Beban Operasional */}
                <div className="pt-2 text-slate-400 font-bold">BEBAN OPERASIONAL (PRO-RATA HARIAN)</div>
                <div className="flex justify-between py-1 pl-4 text-slate-400">
                  <span>Beban Gaji Kasir, Gudang & Staff Toko</span>
                  <span>{formatRupiah(Math.round(operationalExpenses.salaries / 30))}</span>
                </div>
                <div className="flex justify-between py-1 pl-4 text-slate-400">
                  <span>Beban Listrik, Chiller & Pendingin AC</span>
                  <span>{formatRupiah(Math.round(operationalExpenses.electricity / 30))}</span>
                </div>
                <div className="flex justify-between py-1 pl-4 text-slate-400">
                  <span>Beban Sewa & Pemeliharaan Gedung Toko</span>
                  <span>{formatRupiah(Math.round(operationalExpenses.rentAndStore / 30))}</span>
                </div>
                <div className="flex justify-between py-1 pl-4 text-slate-400">
                  <span>Beban Perlengkapan Kasir (Thermal Paper, Plastik)</span>
                  <span>{formatRupiah(Math.round(operationalExpenses.supplies / 30))}</span>
                </div>
                <div className="flex justify-between py-1 pl-2 text-slate-300 font-semibold border-t border-slate-800 pt-1">
                  <span>TOTAL BEBAN OPERASIONAL HARIAN</span>
                  <span>({formatRupiah(dailyExpenses)})</span>
                </div>

                {/* 4. Laba Bersih Akhir */}
                <div className="flex justify-between py-3 text-white font-black text-base border-t-2 border-emerald-500/80 mt-2 bg-emerald-950/20 px-3 rounded-xl">
                  <span className="text-emerald-400">LABA BERSIH OPERASIONAL HARI INI</span>
                  <span className="text-emerald-400">{formatRupiah(netProfitToday)}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: JAM RAMAI & JAM SEPI (PEAK & QUIET HOURS) */}
        {activeTab === 'traffic' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Analisis Distribusi Jam Ramai vs Jam Sepi</h3>
                <p className="text-xs text-slate-400">
                  Membantu Manajer mengoptimalkan jadwal kasir cadangan dan membuat strategi promo jam sepi
                </p>
              </div>
            </div>

            {/* Visual Bar Chart */}
            <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-end gap-4 text-xs">
                <span className="flex items-center gap-1.5 text-amber-400">
                  <span className="w-3 h-3 rounded-sm bg-amber-500" /> Jam Sibuk (Peak)
                </span>
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-3 h-3 rounded-sm bg-emerald-500" /> Normal
                </span>
                <span className="flex items-center gap-1.5 text-sky-400">
                  <span className="w-3 h-3 rounded-sm bg-sky-500" /> Jam Sepi (Quiet)
                </span>
              </div>

              {/* Hourly Chart Bars */}
              <div className="h-56 flex items-end gap-2 pt-8 pb-4 border-b border-slate-800">
                {trafficAnalysis.hourlyData.map((d) => {
                  const maxCount = Math.max(...trafficAnalysis.hourlyData.map((h) => h.transactionsCount), 1);
                  const heightPercent = Math.max(10, (d.transactionsCount / maxCount) * 100);

                  return (
                    <div key={d.hour} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                      {/* Tooltip on hover */}
                      <span className="text-[10px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition whitespace-nowrap">
                        {d.transactionsCount} tx
                      </span>

                      {/* Bar */}
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-lg transition-all duration-300 ${
                          d.isPeak
                            ? 'bg-amber-500 shadow-md shadow-amber-500/30'
                            : d.isQuiet
                            ? 'bg-sky-500/70'
                            : 'bg-emerald-500/80'
                        }`}
                      />

                      {/* Hour label */}
                      <span className="text-[10px] font-mono text-slate-400 transform -rotate-45 sm:rotate-0 mt-1">
                        {d.hour.slice(0, 2)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Actionable Strategy Recommendations */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-800/40 space-y-2">
                  <h4 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Zap className="w-4 h-4" /> Strategi Jam Sibuk (Pukul {trafficAnalysis.busiestHour})
                  </h4>
                  <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
                    <li>Buka 2 kasir paralel untuk mencegah antrean panjang &gt; 3 orang</li>
                    <li>Sediakan staf khusus untuk pembungkusan / packing di meja kasir</li>
                    <li>Aktifkan QRIS statis cadangan di sebelah meja kasir</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-sky-950/30 border border-sky-800/40 space-y-2">
                  <h4 className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" /> Strategi Jam Sepi (Pukul {trafficAnalysis.quietestHour})
                  </h4>
                  <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
                    <li>Program <strong>Happy Hour Diskon 10%</strong> untuk member setia</li>
                    <li>Waktu terbaik bagi bagian gudang untuk restock barang ke rak display</li>
                    <li>Lakukan stock opname kilat barang dengan perputaran cepat</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: LAPORAN PAJAK STANDAR INDONESIA */}
        {activeTab === 'tax' && (
          <div className="space-y-6 max-w-3xl mx-auto">
            <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800 space-y-4">
              <div className="text-center pb-4 border-b border-slate-800">
                <h3 className="font-extrabold text-white text-base">
                  REKAPITULASI PAJAK PERTAMBAHAN NILAI (PPN STANDAR DJP)
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Surat Pemberitahuan Masa PPN (SPT Masa) • Tarif Berlaku: {taxRate}%
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div>
                    <span className="font-semibold text-white block">Dasar Pengenaan Pajak (DPP) Penjualan</span>
                    <span className="text-[10px] text-slate-400">Total nilai penyerahan barang kena pajak</span>
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-200">{formatRupiah(dppTotal)}</span>
                </div>

                <div className="flex justify-between p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div>
                    <span className="font-semibold text-emerald-400 block">PPN Keluaran (Dipungut dari Pelanggan)</span>
                    <span className="text-[10px] text-slate-400">{taxRate}% x DPP Penjualan Toko</span>
                  </div>
                  <span className="font-mono text-sm font-bold text-emerald-400">{formatRupiah(ppnKeluaran)}</span>
                </div>

                <div className="flex justify-between p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div>
                    <span className="font-semibold text-slate-300 block">PPN Masukan (Faktur Masukan Pembelian)</span>
                    <span className="text-[10px] text-slate-400">Pajak yang dibayarkan ke supplier resmi ber-PKP</span>
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-300">({formatRupiah(ppnMasukan)})</span>
                </div>

                <div className="flex justify-between p-4 rounded-xl bg-amber-950/30 border border-amber-800/60 items-center">
                  <div>
                    <span className="font-bold text-amber-300 text-sm block">
                      PPN Kurang Bayar (Wajib Setor ke Kas Negara)
                    </span>
                    <span className="text-[10px] text-amber-400/80">
                      Batas waktu setor akhir bulan berikutnya melalui e-Billing DJP
                    </span>
                  </div>
                  <span className="font-mono text-lg font-black text-amber-400">
                    {formatRupiah(Math.max(0, ppnKurangBayar))}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: ANALISA LOYALITAS MEMBER */}
        {activeTab === 'loyalty' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-xs text-slate-400 block mb-1">Kontribusi Omzet Member</span>
                <span className="text-3xl font-black text-purple-400 font-mono">{memberRevenueShare}%</span>
                <p className="text-xs text-slate-400 mt-1">Dari total omzet seluruh penjualan swalayan</p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-xs text-slate-400 block mb-1">Total Member Terdaftar</span>
                <span className="text-3xl font-black text-white font-mono">{members.length}</span>
                <p className="text-xs text-slate-400 mt-1">Silver, Gold, dan Platinum</p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-xs text-slate-400 block mb-1">Total Poin Beredar</span>
                <span className="text-3xl font-black text-amber-400 font-mono">
                  {members.reduce((acc, m) => acc + m.points, 0)} Poin
                </span>
                <p className="text-xs text-slate-400 mt-1">Potensi liabilitas penukaran voucher promo</p>
              </div>
            </div>

            {/* Top spender members table */}
            <div className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-3">
              <h4 className="font-bold text-white text-xs">Peringkat Pelanggan Paling Loyal (Top Spenders)</h4>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-2.5">Peringkat</th>
                    <th className="p-2.5">Nama Member</th>
                    <th className="p-2.5">Nomor HP</th>
                    <th className="p-2.5">Tier</th>
                    <th className="p-2.5 text-right">Total Belanja Akumulasi</th>
                    <th className="p-2.5 text-center">Saldo Poin</th>
                    <th className="p-2.5">Timestamp Registrasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {topMembers.map((m, idx) => (
                    <tr key={m.id} className="hover:bg-slate-900/60">
                      <td className="p-2.5 font-bold text-indigo-400">#{idx + 1}</td>
                      <td className="p-2.5 font-bold text-white">{m.name}</td>
                      <td className="p-2.5 font-mono text-slate-400">{m.phone}</td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            m.tier === 'Platinum'
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                              : m.tier === 'Gold'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {m.tier}
                        </span>
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-emerald-400">
                        {formatRupiah(m.totalSpend)}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-amber-400">{m.points}</td>
                      <td className="p-2.5 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                        {formatTableTimestamp(m.registeredAt || m.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
