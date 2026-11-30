import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Barcode,
  AlertTriangle,
  Plus,
  Search,
  CheckCircle2,
  Calendar,
  Layers,
  Truck,
  ArrowUpDown,
  FileSpreadsheet,
  Trash2,
  Edit,
  ClipboardList,
  ShieldAlert,
  Smartphone,
  Save,
  RefreshCw,
} from 'lucide-react';
import {
  AdjustmentReason,
  Category,
  Product,
  ProductUnit,
  StockAdjustment,
  StockOpnameItem,
  Supplier,
  User,
} from '../../types/index.ts';
import { db } from '../../db/offlineStorage.ts';
import { checkExpiryStatus, formatRupiah } from '../../utils/posCalculations.ts';
import { playBarcodeBeep, playSuccessChime } from '../../utils/audioBeep.ts';
import {
  filterOnlyDigits,
  formatTableTimestamp,
  preventAlphabetKeyDown,
} from '../../utils/numericInputHelper.ts';

interface Props {
  activeUser: User;
}

export const WarehouseView: React.FC<Props> = ({ activeUser }) => {
  const [activeTab, setActiveTab] = useState<'master' | 'expiry' | 'opname' | 'adjustment' | 'po'>('master');

  // Master Data
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('Semua');

  // Product Add / Edit Modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);

  // Stock Opname Android Mode State
  const [opnameBarcode, setOpnameBarcode] = useState('');
  const [opnameQtyInput, setOpnameQtyInput] = useState<number>(1);
  const [opnameItems, setOpnameItems] = useState<StockOpnameItem[]>([]);
  const [isOpnameSaved, setIsOpnameSaved] = useState(false);

  // Stock Adjustment Form State
  const [adjustProductId, setAdjustProductId] = useState('');
  const [adjustQty, setAdjustQty] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState<AdjustmentReason>('Barang Rusak');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>([]);

  const loadData = () => {
    setProducts(db.getProducts());
    setCategories(db.getCategories());
    setSuppliers(db.getSuppliers());
    setAdjustments(db.getStockAdjustments());
  };

  useEffect(() => {
    loadData();
    const unsub = db.subscribe(loadData);
    return () => unsub();
  }, []);

  // Initialize stock opname items from products
  const startNewOpnameSession = () => {
    const items: StockOpnameItem[] = products.map((p) => ({
      productId: p.id,
      productName: p.name,
      barcode: p.barcode,
      systemStock: p.stock,
      physicalStock: p.stock, // Default matches system, user updates via scanner
      variance: 0,
      unit: p.unit,
      notes: '',
    }));
    setOpnameItems(items);
    setIsOpnameSaved(false);
  };

  // Handle Barcode Scan in Opname
  const handleOpnameScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opnameBarcode.trim()) return;

    const target = opnameItems.find(
      (item) =>
        item.barcode.toLowerCase() === opnameBarcode.trim().toLowerCase() ||
        item.productName.toLowerCase().includes(opnameBarcode.trim().toLowerCase())
    );

    if (target) {
      playBarcodeBeep();
      setOpnameItems((prev) =>
        prev.map((item) => {
          if (item.productId === target.productId) {
            const newPhys = item.physicalStock + opnameQtyInput;
            return {
              ...item,
              physicalStock: newPhys,
              variance: newPhys - item.systemStock,
            };
          }
          return item;
        })
      );
      setOpnameBarcode('');
      setOpnameQtyInput(1);
    } else {
      alert(`Barcode "${opnameBarcode}" tidak ditemukan!`);
    }
  };

  // Finalize Opname and auto-generate adjustments
  const handleFinalizeOpname = () => {
    const variances = opnameItems.filter((i) => i.variance !== 0);
    if (variances.length === 0) {
      alert('Semua stok cocok! Tidak ada selisih fisik.');
      return;
    }

    if (confirm(`Terdapat ${variances.length} produk dengan selisih stok. Terapkan penyesuaian stok otomatis?`)) {
      variances.forEach((v) => {
        db.recordStockAdjustment({
          productId: v.productId,
          productName: v.productName,
          quantityAdjusted: v.variance,
          reason: 'Hilang / Selisih Fisik',
          notes: `Hasil Stock Opname Barcode oleh ${activeUser.name}. Selisih: ${v.variance > 0 ? '+' : ''}${v.variance} ${v.unit}`,
          userId: activeUser.id,
          userName: activeUser.name,
        });
      });

      db.saveStockOpname({
        id: `opn-${Date.now()}`,
        date: new Date().toISOString(),
        auditorName: activeUser.name,
        status: 'Finalized',
        items: opnameItems,
        totalVarianceCount: variances.length,
      });

      playSuccessChime();
      setIsOpnameSaved(true);
      alert('Stock Opname berhasil difinalisasi dan saldo fisik telah diperbarui!');
    }
  };

  // Handle Manual Stock Adjustment
  const handleCreateAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustProductId) {
      alert('Pilih barang terlebih dahulu!');
      return;
    }
    if (adjustQty === 0) {
      alert('Jumlah penyesuaian tidak boleh nol!');
      return;
    }

    const prod = products.find((p) => p.id === adjustProductId);
    if (!prod) return;

    db.recordStockAdjustment({
      productId: prod.id,
      productName: prod.name,
      quantityAdjusted: adjustQty,
      reason: adjustReason,
      notes: adjustNotes || 'Penyesuaian stok manual gudang',
      userId: activeUser.id,
      userName: activeUser.name,
    });

    playSuccessChime();
    setAdjustProductId('');
    setAdjustQty(0);
    setAdjustNotes('');
    alert('Penyesuaian stok berhasil dicatat ke sistem audit!');
  };

  // Handle Save Product (Add or Edit)
  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    db.saveProduct(editingProduct);
    playSuccessChime();
    setEditingProduct(null);
    setIsNewProduct(false);
  };

  // Filtered master list
  const filteredProducts = products.filter((p) => {
    const matchesCat = filterCat === 'Semua' || p.category === filterCat;
    const matchesSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode.includes(search) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  // Expiry categorized lists
  const expiredList = products.filter((p) => checkExpiryStatus(p.expiryDate).level === 'expired');
  const criticalExpiryList = products.filter((p) => checkExpiryStatus(p.expiryDate).level === 'critical');
  const warningExpiryList = products.filter((p) => checkExpiryStatus(p.expiryDate).level === 'warning');

  // Low stock products
  const lowStockProducts = products.filter((p) => p.stock <= p.minStock);

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-80px)] overflow-hidden">
      {/* Top Header & Navigation Tabs */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400">
            <Boxes className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Manajemen Gudang & Inventaris</h2>
            <p className="text-xs text-slate-400">
              Sinkronisasi stok fisik, pelacakan kedaluwarsa, stock opname barcode & audit barang
            </p>
          </div>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('master')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'master' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            📦 Master Barang ({products.length})
          </button>
          <button
            onClick={() => setActiveTab('expiry')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === 'expiry' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            ⏳ Kedaluwarsa
            {(expiredList.length > 0 || criticalExpiryList.length > 0) && (
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
            )}
          </button>
          <button
            onClick={() => {
              setActiveTab('opname');
              if (opnameItems.length === 0) startNewOpnameSession();
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
              activeTab === 'opname' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            Opname Barcode
          </button>
          <button
            onClick={() => setActiveTab('adjustment')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === 'adjustment' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            ⚖️ Adjust Stok
          </button>
          <button
            onClick={() => setActiveTab('po')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
              activeTab === 'po' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            Restock PO ({lowStockProducts.length})
          </button>
        </div>
      </div>

      {/* TAB CONTENT */}
      <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-xl">
        {/* TAB 1: MASTER DATA BARANG */}
        {activeTab === 'master' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Filter and Add Bar */}
            <div className="p-4 bg-slate-850 border-b border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari barcode / nama produk..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs"
                  />
                </div>

                <select
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-300"
                >
                  <option value="Semua">Semua Kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => {
                  setEditingProduct({
                    id: `prod-${Date.now()}`,
                    barcode: `899${Math.floor(1000000000 + Math.random() * 9000000000)}`,
                    sku: `SKU-${Date.now().toString().slice(-4)}`,
                    name: '',
                    category: categories[0]?.name || 'Kebutuhan Pokok (Sembako)',
                    unit: 'pcs',
                    costPrice: 0,
                    sellingPrice: 0,
                    stock: 0,
                    minStock: 5,
                    expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0],
                    locationRack: 'A1-01',
                  });
                  setIsNewProduct(true);
                }}
                className="w-full sm:w-auto px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition shadow-md shadow-amber-600/20"
              >
                <Plus className="w-4 h-4" />
                Tambah Produk Baru
              </button>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-950 sticky top-0 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="p-3">ID Database</th>
                    <th className="p-3">Barcode & SKU</th>
                    <th className="p-3">Nama Produk</th>
                    <th className="p-3">Kategori & Rak</th>
                    <th className="p-3 text-right">Harga Modal (HPP)</th>
                    <th className="p-3 text-right">Harga Jual</th>
                    <th className="p-3 text-center">Stok Fisik</th>
                    <th className="p-3">Status Kedaluwarsa</th>
                    <th className="p-3">Timestamp Update</th>
                    <th className="p-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredProducts.map((p) => {
                    const exp = checkExpiryStatus(p.expiryDate);
                    const margin = p.sellingPrice > 0 ? (((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100).toFixed(1) : 0;

                    return (
                      <tr key={p.id} className="hover:bg-slate-800/50 transition">
                        <td className="p-3 font-mono">
                          <span className="font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                            #{p.id}
                          </span>
                        </td>
                        <td className="p-3 font-mono">
                          <span className="font-bold text-white block">{p.barcode}</span>
                          <span className="text-[10px] text-slate-500">{p.sku}</span>
                        </td>
                        <td className="p-3 font-medium text-slate-200">
                          {p.name}
                          {p.isExclusivePreorder && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[9px] font-bold">
                              PREORDER
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-slate-400">
                          <div>{p.category}</div>
                          <span className="text-[10px] text-amber-400/80 font-mono">Rak: {p.locationRack}</span>
                        </td>
                        <td className="p-3 text-right font-mono text-slate-400">{formatRupiah(p.costPrice)}</td>
                        <td className="p-3 text-right font-mono font-semibold text-emerald-400">
                          {formatRupiah(p.sellingPrice)}
                          <span className="block text-[9px] text-slate-500 font-normal">Margin: {margin}%</span>
                        </td>
                        <td className="p-3 text-center font-mono">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-xs ${
                              p.stock <= p.minStock
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-slate-800 text-slate-200'
                            }`}
                          >
                            {p.stock} {p.unit}
                          </span>
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              exp.level === 'expired'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                : exp.level === 'critical'
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                : exp.level === 'warning'
                                ? 'bg-yellow-500/10 text-yellow-300 border-yellow-500/30'
                                : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                            }`}
                          >
                            {exp.label}
                          </span>
                          <span className="block text-[10px] text-slate-500 font-mono mt-0.5">{p.expiryDate}</span>
                        </td>
                        <td className="p-3 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                          {formatTableTimestamp(p.updatedAt || p.createdAt)}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => {
                              setEditingProduct(p);
                              setIsNewProduct(false);
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: MANAJEMEN KEDALUWARSA */}
        {activeTab === 'expiry' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {/* Banner summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60">
                <span className="text-xs text-rose-300 font-bold block mb-1">SUDAH KEDALUWARSA</span>
                <span className="text-3xl font-black text-rose-400 font-mono">{expiredList.length}</span>
                <p className="text-xs text-rose-300/80 mt-1">Harus segera ditarik dari rak pajang</p>
              </div>
              <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-800/60">
                <span className="text-xs text-amber-300 font-bold block mb-1">KRITIS (&lt; 7 HARI)</span>
                <span className="text-3xl font-black text-amber-400 font-mono">{criticalExpiryList.length}</span>
                <p className="text-xs text-amber-300/80 mt-1">Siapkan diskon cuci gudang / retur supplier</p>
              </div>
              <div className="p-4 rounded-xl bg-yellow-950/30 border border-yellow-800/50">
                <span className="text-xs text-yellow-300 font-bold block mb-1">PERINGATAN (&lt; 30 HARI)</span>
                <span className="text-3xl font-black text-yellow-400 font-mono">{warningExpiryList.length}</span>
                <p className="text-xs text-yellow-300/80 mt-1">Prioritaskan display di rak bagian depan (FIFO)</p>
              </div>
            </div>

            {/* List of critical and expired items */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                Daftar Barang Memerlukan Tindakan Cepat
              </h3>
              <div className="space-y-2">
                {[...expiredList, ...criticalExpiryList, ...warningExpiryList].map((p) => {
                  const exp = checkExpiryStatus(p.expiryDate);
                  return (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">{p.name}</span>
                          <span className="font-mono text-xs text-slate-400">({p.barcode})</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                          <span>
                            Rak: <strong className="text-slate-200">{p.locationRack}</strong>
                          </span>
                          <span>•</span>
                          <span>
                            Stok Saat Ini: <strong className="text-slate-200">{p.stock} {p.unit}</strong>
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-rose-300">Exp: {p.expiryDate}</span>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            if (confirm(`Musnahkan / buang stok kedaluwarsa untuk "${p.name}"?`)) {
                              db.recordStockAdjustment({
                                productId: p.id,
                                productName: p.name,
                                quantityAdjusted: -p.stock,
                                reason: 'Kedaluwarsa',
                                notes: 'Pemusnahan barang kedaluwarsa dari rak swalayan',
                                userId: activeUser.id,
                                userName: activeUser.name,
                              });
                              playSuccessChime();
                              alert('Stok berhasil dimusnahkan dan dicatat pada audit laporan!');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-semibold transition"
                        >
                          Tarik & Buang Stok
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: STOCK OPNAME BARCODE SCANNER (ANDROID SIMULATION) */}
        {activeTab === 'opname' && (
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            {/* Opname Scanner Input Bar */}
            <div className="w-full md:w-80 bg-slate-950 p-4 border-r border-slate-800 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-indigo-400">
                  <Smartphone className="w-5 h-5" />
                  <span className="font-bold text-sm text-white">Scanner Opname Barcode</span>
                </div>
                <p className="text-xs text-slate-400">
                  Simulasi aplikasi opname Android untuk audit stok langsung di rak toko menggunakan scanner barcode.
                </p>

                <form onSubmit={handleOpnameScan} className="space-y-3">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Scan Barcode Barang</label>
                    <input
                      type="text"
                      value={opnameBarcode}
                      onChange={(e) => setOpnameBarcode(e.target.value)}
                      placeholder="Arahkan barcode scan..."
                      autoFocus
                      className="w-full p-2.5 bg-slate-900 border border-indigo-500/60 rounded-xl text-white font-mono text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Jumlah Fisik Tambahan</label>
                    <input
                      type="number"
                      min={1}
                      value={opnameQtyInput}
                      onChange={(e) => setOpnameQtyInput(Math.max(1, Number(e.target.value)))}
                      className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl shadow-md transition"
                  >
                    Hitung Item (Enter)
                  </button>
                </form>

                <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 text-xs text-slate-400 space-y-1">
                  <div className="flex justify-between">
                    <span>Auditor:</span>
                    <span className="font-semibold text-white">{activeUser.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Item Dihitung:</span>
                    <span className="font-mono text-indigo-400 font-bold">{opnameItems.length}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 space-y-2">
                <button
                  type="button"
                  onClick={handleFinalizeOpname}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/20 transition"
                >
                  Finalisasi & Terapkan Selisih
                </button>
                <button
                  type="button"
                  onClick={startNewOpnameSession}
                  className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-xl transition"
                >
                  Reset Sesi Opname
                </button>
              </div>
            </div>

            {/* Opname Table */}
            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-950 sticky top-0 border-b border-slate-800 text-slate-400 uppercase font-semibold">
                  <tr>
                    <th className="p-3">Barcode</th>
                    <th className="p-3">Nama Produk</th>
                    <th className="p-3 text-center">Stok Sistem</th>
                    <th className="p-3 text-center">Hasil Hitung Fisik</th>
                    <th className="p-3 text-center">Selisih (Variance)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {opnameItems.map((item) => (
                    <tr key={item.productId} className="hover:bg-slate-800/40">
                      <td className="p-3 font-mono text-slate-400">{item.barcode}</td>
                      <td className="p-3 font-medium text-white">{item.productName}</td>
                      <td className="p-3 text-center font-mono text-slate-300">{item.systemStock} {item.unit}</td>
                      <td className="p-3 text-center font-mono font-bold text-indigo-300">
                        {item.physicalStock} {item.unit}
                      </td>
                      <td className="p-3 text-center font-mono">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold ${
                            item.variance === 0
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : item.variance < 0
                              ? 'bg-rose-500/20 text-rose-400'
                              : 'bg-amber-500/20 text-amber-400'
                          }`}
                        >
                          {item.variance > 0 ? `+${item.variance}` : item.variance} {item.unit}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: ADJUST STOK TIDAK VALID */}
        {activeTab === 'adjustment' && (
          <div className="flex-1 p-6 overflow-y-auto flex flex-col lg:flex-row gap-6">
            {/* Form Adjust */}
            <div className="w-full lg:w-96 bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-4 h-fit">
              <div className="flex items-center gap-2 text-amber-400">
                <ShieldAlert className="w-5 h-5" />
                <h3 className="font-bold text-white text-sm">Form Penyesuaian Stok</h3>
              </div>

              <form onSubmit={handleCreateAdjustment} className="space-y-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Pilih Produk</label>
                  <select
                    value={adjustProductId}
                    onChange={(e) => setAdjustProductId(e.target.value)}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs"
                    required
                  >
                    <option value="">-- Pilih Barang --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stok: {p.stock} {p.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">
                    Jumlah Penyesuaian (+ Tambah / - Kurang) <span className="text-slate-500">(Hanya Angka)</span>
                  </label>
                  <input
                    type="text"
                    value={adjustQty ? adjustQty.toString() : ''}
                    onKeyDown={(e) => {
                      if (e.key === '-' && !e.currentTarget.value.includes('-')) return;
                      preventAlphabetKeyDown(e);
                    }}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[a-zA-Z]/g, '');
                      setAdjustQty(val === '-' ? 0 : parseInt(val, 10) || 0);
                    }}
                    placeholder="Contoh: -3 (rusak) atau 5 (retur)"
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-sm"
                    required
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Gunakan tanda minus (-) untuk mengurangi stok fisik</p>
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">Alasan Penyesuaian</label>
                  <select
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value as AdjustmentReason)}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs"
                  >
                    <option value="Barang Rusak">Barang Rusak (Kemasan pecah/bocor)</option>
                    <option value="Hilang / Selisih Fisik">Hilang / Selisih Fisik</option>
                    <option value="Kedaluwarsa">Kedaluwarsa (Expired)</option>
                    <option value="Sample / Promosi">Sample / Promosi Toko</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">Catatan Audit</label>
                  <textarea
                    value={adjustNotes}
                    onChange={(e) => setAdjustNotes(e.target.value)}
                    placeholder="Tuliskan nomor berita acara / penyebab..."
                    rows={3}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-md transition"
                >
                  Simpan Penyesuaian Stok
                </button>
              </form>
            </div>

            {/* Adjustment History Audit Table */}
            <div className="flex-1 bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden flex flex-col">
              <div className="p-4 bg-slate-900 border-b border-slate-800">
                <h4 className="font-bold text-white text-xs">Riwayat Audit Penyesuaian Stok</h4>
              </div>
              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="p-3">Waktu</th>
                      <th className="p-3">Nama Produk</th>
                      <th className="p-3 text-center">Jumlah</th>
                      <th className="p-3">Alasan</th>
                      <th className="p-3">Petugas</th>
                      <th className="p-3">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {adjustments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-slate-500">
                          Belum ada catatan penyesuaian stok.
                        </td>
                      </tr>
                    ) : (
                      adjustments.map((adj) => (
                        <tr key={adj.id} className="hover:bg-slate-900/50">
                          <td className="p-3 font-mono text-slate-400 whitespace-nowrap">
                            {formatTableTimestamp(adj.date || adj.createdAt)}
                          </td>
                          <td className="p-3 font-medium text-white">{adj.productName}</td>
                          <td className="p-3 text-center font-mono font-bold">
                            <span className={adj.quantityAdjusted < 0 ? 'text-rose-400' : 'text-emerald-400'}>
                              {adj.quantityAdjusted > 0 ? `+${adj.quantityAdjusted}` : adj.quantityAdjusted}
                            </span>
                          </td>
                          <td className="p-3 text-slate-300">{adj.reason}</td>
                          <td className="p-3 text-slate-400">{adj.userName}</td>
                          <td className="p-3 text-slate-400 italic text-[11px]">{adj.notes}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: RESTOCK & PURCHASE ORDERS */}
        {activeTab === 'po' && (
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Rekomendasi Restock Barang (Stok Menipis)</h3>
                <p className="text-xs text-slate-400">Barang yang berada pada atau di bawah batas minimum stok swalayan</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-xl bg-slate-800/80 border border-amber-500/40 flex items-center justify-between gap-3"
                >
                  <div>
                    <h5 className="font-bold text-sm text-white">{p.name}</h5>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">{p.barcode}</p>
                    <div className="flex items-center gap-2 mt-2 text-xs">
                      <span className="text-rose-400 font-bold">
                        Stok Sekarang: {p.stock} {p.unit}
                      </span>
                      <span>•</span>
                      <span className="text-slate-400">Min. Stok: {p.minStock}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      alert(`Purchase Order (PO) otomatis dibuat untuk ${p.name} sebanyak 24 ${p.unit} ke supplier resmi.`);
                      playSuccessChime();
                    }}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition"
                  >
                    Buat PO Restock
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MODAL: ADD / EDIT PRODUCT */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-800 border-b border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-base">
                {isNewProduct ? 'Tambah Master Barang Baru' : 'Edit Data Master Barang'}
              </h3>
              <button onClick={() => setEditingProduct(null)} className="text-slate-400 hover:text-white p-1">
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Barcode</label>
                  <input
                    type="text"
                    value={editingProduct.barcode}
                    onChange={(e) => setEditingProduct({ ...editingProduct, barcode: e.target.value })}
                    required
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">SKU</label>
                  <input
                    type="text"
                    value={editingProduct.sku}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                    required
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Nama Produk</label>
                <input
                  type="text"
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  required
                  placeholder="Contoh: Minyak Goreng Bimoli 2L"
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Kategori</label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Satuan Unit</label>
                  <select
                    value={editingProduct.unit}
                    onChange={(e) => setEditingProduct({ ...editingProduct, unit: e.target.value as ProductUnit })}
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs"
                  >
                    {['pcs', 'pack', 'box', 'kg', 'botol', 'kaleng', 'dus', 'renceng'].map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Harga Modal / HPP (Rp) <span className="text-slate-500">(Angka)</span></label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editingProduct.costPrice ? editingProduct.costPrice.toString() : ''}
                    onKeyDown={(e) => preventAlphabetKeyDown(e)}
                    onChange={(e) => setEditingProduct({ ...editingProduct, costPrice: Number(filterOnlyDigits(e.target.value)) || 0 })}
                    required
                    placeholder="0"
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Harga Jual (Rp) <span className="text-slate-500">(Angka)</span></label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editingProduct.sellingPrice ? editingProduct.sellingPrice.toString() : ''}
                    onKeyDown={(e) => preventAlphabetKeyDown(e)}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sellingPrice: Number(filterOnlyDigits(e.target.value)) || 0 })}
                    required
                    placeholder="0"
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-emerald-400 font-mono text-xs font-bold focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Stok Fisik <span className="text-slate-500">(Angka)</span></label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editingProduct.stock ? editingProduct.stock.toString() : ''}
                    onKeyDown={(e) => preventAlphabetKeyDown(e)}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(filterOnlyDigits(e.target.value)) || 0 })}
                    required
                    placeholder="0"
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs focus:border-indigo-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Batas Minimum <span className="text-slate-500">(Angka)</span></label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editingProduct.minStock ? editingProduct.minStock.toString() : ''}
                    onKeyDown={(e) => preventAlphabetKeyDown(e)}
                    onChange={(e) => setEditingProduct({ ...editingProduct, minStock: Number(filterOnlyDigits(e.target.value)) || 0 })}
                    required
                    placeholder="0"
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs focus:border-indigo-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Lokasi Rak</label>
                  <input
                    type="text"
                    value={editingProduct.locationRack}
                    onChange={(e) => setEditingProduct({ ...editingProduct, locationRack: e.target.value })}
                    placeholder="Contoh: A1-02"
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Tanggal Kedaluwarsa (Expired Date)</label>
                <input
                  type="date"
                  value={editingProduct.expiryDate}
                  onChange={(e) => setEditingProduct({ ...editingProduct, expiryDate: e.target.value })}
                  required
                  className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs"
                />
              </div>

              <div className="pt-4 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-md transition"
                >
                  Simpan Produk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
