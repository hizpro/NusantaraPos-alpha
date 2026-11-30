import React, { useState, useEffect, useRef } from 'react';
import {
  Barcode,
  Search,
  Plus,
  Minus,
  Trash2,
  UserCheck,
  CreditCard,
  QrCode,
  Banknote,
  PauseCircle,
  PlayCircle,
  Percent,
  Sparkles,
  AlertTriangle,
  ShoppingBag,
  ArrowRight,
  CheckCircle2,
  Phone,
  Tag,
  Zap,
  Clock,
  CornerDownLeft,
} from 'lucide-react';
import { CartItem, Member, PaymentMethod, Product, Transaction, User } from '../../types/index.ts';
import { db } from '../../db/offlineStorage.ts';
import {
  calculateCartTotals,
  calculateChange,
  checkExpiryStatus,
  formatRupiah,
  getTierDiscount,
  parseSearchboxInput,
} from '../../utils/posCalculations.ts';
import {
  filterOnlyDigits,
  formatTableTimestamp,
  preventAlphabetKeyDown,
} from '../../utils/numericInputHelper.ts';
import { playBarcodeBeep, playErrorBuzzer, playSuccessChime } from '../../utils/audioBeep.ts';
import { QRISPaymentModal } from './QRISPaymentModal.tsx';
import { ReceiptModal } from './ReceiptModal.tsx';

interface Props {
  activeUser: User;
  onOpenShortcuts: () => void;
  onOpenPrinter: () => void;
}

export const POSCashierView: React.FC<Props> = ({ activeUser, onOpenShortcuts, onOpenPrinter }) => {
  // Products and Categories
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');

  // Unified Searchbox (Single Input for Barcode, ID Barang, Member MBR, and Product Name)
  const [searchboxValue, setSearchboxValue] = useState<string>('');
  const searchboxRef = useRef<HTMLInputElement>(null);

  // Cart state
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [manualDiscountPercent, setManualDiscountPercent] = useState<number>(0);
  const [heldCarts, setHeldCarts] = useState<
    Array<{ id: string; time: string; customerNote: string; items: CartItem[]; member?: Member; timestamp: string }>
  >([]);

  // Ref to last cart item's quantity input for keyboard-driven navigation (- and ArrowDown)
  const lastCartQtyInputRef = useRef<HTMLInputElement>(null);

  // Toast feedback state
  const [feedbackToast, setFeedbackToast] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  // Member state
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [memberPhoneInput, setMemberPhoneInput] = useState<string>('');
  const [showMemberModal, setShowMemberModal] = useState<boolean>(false);

  // Payment dialog state
  const [showPayModal, setShowPayModal] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashGiven, setCashGiven] = useState<number>(0);
  const [ewalletProvider, setEwalletProvider] = useState<string>('GoPay');
  const [cardBank, setCardBank] = useState<string>('BCA');

  // QRIS & Receipt Modals
  const [showQRISModal, setShowQRISModal] = useState<boolean>(false);
  const [completedTx, setCompletedTx] = useState<Transaction | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState<boolean>(false);

  const [mobileTab, setMobileTab] = useState<'catalog' | 'cart'>('catalog');

  // Sync state & tax
  const taxRate = db.getTaxRate();

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setFeedbackToast({ text, type });
    setTimeout(() => {
      setFeedbackToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const loadData = () => {
    const prods = db.getProducts();
    setProducts(prods);
    const cats = ['Semua', ...Array.from(new Set(prods.map((p) => p.category)))];
    setCategories(cats);
    setMembers(db.getMembers());
  };

  useEffect(() => {
    loadData();
    const unsub = db.subscribe(loadData);
    return () => unsub();
  }, []);

  // Global Keyboard shortcut listener (F1 - F10, ESC)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        onOpenShortcuts();
      } else if (e.key === 'F2') {
        e.preventDefault();
        searchboxRef.current?.focus();
        searchboxRef.current?.select();
      } else if (e.key === 'F3') {
        e.preventDefault();
        setShowMemberModal(true);
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (cartItems.length > 0) {
          setShowPayModal(true);
        }
      } else if (e.key === 'F8') {
        e.preventDefault();
        const disc = prompt('Masukkan persentase diskon promo (%):', manualDiscountPercent.toString());
        if (disc !== null) {
          const num = parseFloat(filterOnlyDigits(disc));
          if (!isNaN(num) && num >= 0 && num <= 100) {
            setManualDiscountPercent(num);
          }
        }
      } else if (e.key === 'F9') {
        e.preventDefault();
        handleHoldOrRecallCart();
      } else if (e.key === 'F10') {
        e.preventDefault();
        if (cartItems.length > 0) {
          setShowQRISModal(true);
        }
      } else if (e.key === 'Escape') {
        setShowPayModal(false);
        setShowMemberModal(false);
        setShowQRISModal(false);
        searchboxRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cartItems, manualDiscountPercent, onOpenShortcuts]);

  // Total calculations
  const effectiveDiscount = Math.max(manualDiscountPercent, getTierDiscount(selectedMember?.tier));
  const totals = calculateCartTotals(cartItems, effectiveDiscount, taxRate);
  const changeAmount = calculateChange(cashGiven, totals.grandTotal);

  // Cart operations
  const addToCart = (product: Product, qty: number = 1) => {
    if (product.stock <= 0 && !product.isExclusivePreorder) {
      playErrorBuzzer();
      showToast(`Stok "${product.name}" habis! Hubungi bagian gudang.`, 'error');
      return;
    }

    playBarcodeBeep();
    const currentTimestamp = formatTableTimestamp();

    setCartItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.product.id === product.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const newQty = updated[existingIdx].quantity + qty;
        const price = updated[existingIdx].customPrice ?? product.sellingPrice;
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: newQty,
          subtotal: price * newQty,
          scannedAt: currentTimestamp,
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            product,
            quantity: qty,
            discountPercent: 0,
            subtotal: product.sellingPrice * qty,
            scannedAt: currentTimestamp,
          },
        ];
      }
    });
  };

  const setCartQtyDirect = (productId: string, newQty: number) => {
    if (newQty <= 0) {
      removeCartItem(productId);
      return;
    }
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.product.id === productId) {
          const price = item.customPrice ?? item.product.sellingPrice;
          return {
            ...item,
            quantity: newQty,
            subtotal: price * newQty,
            scannedAt: formatTableTimestamp(),
          };
        }
        return item;
      })
    );
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCartItems((prev) => {
      return prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
            const price = item.customPrice ?? item.product.sellingPrice;
            return {
              ...item,
              quantity: newQty,
              subtotal: price * newQty,
              scannedAt: formatTableTimestamp(),
            };
          }
          return item;
        })
        .filter(Boolean) as CartItem[];
    });
  };

  const removeCartItem = (productId: string) => {
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
    searchboxRef.current?.focus();
  };

  const clearCart = () => {
    if (cartItems.length === 0) return;
    if (confirm('Kosongkan keranjang belanja kasir?')) {
      setCartItems([]);
      setSelectedMember(null);
      setManualDiscountPercent(0);
      setCashGiven(0);
      searchboxRef.current?.focus();
    }
  };

  /**
   * Unified Searchbox Submit Handler
   * Mengimplementasikan 4 aturan spesifikasi:
   * 1. Awalan MBR -> Scan Member
   * 2. Full angka di atas 19 digit -> Cari kode barcode
   * 3. Digit angka kurang dari 10 -> Cari ID Barang database (bukan barcode)
   * 4. Teks biasa -> Cari nama barang / SKU
   */
  const handleSearchboxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchboxValue.trim();
    if (!trimmed) return;

    const parsed = parseSearchboxInput(trimmed);

    // 1. Scan Member dengan awalan MBR
    if (parsed.type === 'MEMBER') {
      const member = db.findMemberByCodeOrPhone(parsed.query);
      if (member) {
        setSelectedMember(member);
        setSearchboxValue('');
        playSuccessChime();
        showToast(
          `Member Aktif: ${member.name} (${member.tier} - Diskon ${member.discountPercent}%)`,
          'success'
        );
      } else {
        playErrorBuzzer();
        showToast(`Member dengan kode "${parsed.query}" tidak ditemukan di database!`, 'error');
      }
      return;
    }

    // 2. Cari ID Barang Database (digit angka < 10)
    if (parsed.type === 'PRODUCT_ID') {
      const prod = db.findProductById(parsed.query);
      if (prod) {
        addToCart(prod, 1);
        setSearchboxValue('');
        showToast(`[ID Barang #${prod.id}] "${prod.name}" ditambahkan`, 'success');
      } else {
        playErrorBuzzer();
        showToast(`ID Barang #${parsed.query} tidak terdaftar pada tabel database!`, 'error');
      }
      return;
    }

    // 3. Scan Barcode (full angka > 19 digit atau barcode standar)
    if (parsed.type === 'BARCODE') {
      const prod = db.findProductByBarcode(parsed.query);
      if (prod) {
        addToCart(prod, 1);
        setSearchboxValue('');
        showToast(`[Barcode] "${prod.name}" ditambahkan`, 'success');
      } else {
        playErrorBuzzer();
        showToast(`Barcode "${parsed.query}" tidak terdaftar di sistem swalayan!`, 'error');
      }
      return;
    }

    // 4. Cari Nama Barang
    const matching = products.filter(
      (p) =>
        p.name.toLowerCase().includes(parsed.query.toLowerCase()) ||
        p.sku.toLowerCase().includes(parsed.query.toLowerCase())
    );

    if (matching.length > 0) {
      // Masukkan hasil paling relevan
      addToCart(matching[0], 1);
      setSearchboxValue('');
      showToast(`"${matching[0].name}" ditambahkan`, 'success');
    } else {
      playErrorBuzzer();
      showToast(`Produk dengan nama "${parsed.query}" tidak ditemukan!`, 'error');
    }
  };

  /**
   * Keyboard shortcuts saat berada di searchbox:
   * "pada saat fokus di searchbox dan tombol minus atau tombol row down pada keyboard ditekan
   *  maka akan fokus ke inputan terakhir dari kasir, dan ketika di enter dibagian itu,
   *  maka quantity tersorot siap direplace dengan nominal baru."
   */
  const handleSearchboxKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === '-' || e.code === 'NumpadSubtract' || e.key === 'ArrowDown') {
      if (cartItems.length > 0) {
        e.preventDefault();
        // Alihkan fokus ke inputan quantity item terakhir kasir
        if (lastCartQtyInputRef.current) {
          lastCartQtyInputRef.current.focus();
          lastCartQtyInputRef.current.select();
        }
      }
    }
  };

  /**
   * Keyboard handler pada inputan quantity item terakhir kasir:
   * "ketika di enter dibagian itu, maka quantity tersorot siap direplace dengan nominal baru."
   * Pada keseluruhan sistem memfilter sedari awal aturan input, utk angka maka tidak boleh ada alpabet.
   */
  const handleCartQtyKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    productId: string
  ) => {
    // Filter alfabet sedari awal!
    preventAlphabetKeyDown(e);

    if (e.key === 'Enter') {
      e.preventDefault();
      const target = e.currentTarget;
      const cleanVal = filterOnlyDigits(target.value);
      const parsed = parseInt(cleanVal, 10);

      if (!isNaN(parsed) && parsed > 0) {
        setCartQtyDirect(productId, parsed);
        playBarcodeBeep();
        showToast(`Quantity diupdate menjadi ${parsed}`, 'info');
      } else if (parsed === 0) {
        removeCartItem(productId);
      }
      // Kembalikan fokus ke searchbox untuk scan berikutnya
      searchboxRef.current?.focus();
    } else if (e.key === 'Escape' || e.key === 'ArrowUp') {
      e.preventDefault();
      searchboxRef.current?.focus();
    }
  };

  // Hold / Recall cart
  const handleHoldOrRecallCart = () => {
    const currentTimestamp = formatTableTimestamp();
    if (cartItems.length > 0) {
      const note = prompt(
        'Keterangan Keranjang Tahan (cth: Antri ATM, Member ambil barang tambahan):',
        `Pelanggan #${heldCarts.length + 1}`
      );
      if (note !== null) {
        setHeldCarts((prev) => [
          ...prev,
          {
            id: `hold-${Date.now()}`,
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            timestamp: currentTimestamp,
            customerNote: note || `Antrean #${prev.length + 1}`,
            items: cartItems,
            member: selectedMember || undefined,
          },
        ]);
        setCartItems([]);
        setSelectedMember(null);
        setManualDiscountPercent(0);
        playSuccessChime();
        showToast('Keranjang berhasil ditahan', 'info');
        searchboxRef.current?.focus();
      }
    } else if (heldCarts.length > 0) {
      const [oldest, ...rest] = heldCarts;
      setCartItems(oldest.items);
      if (oldest.member) setSelectedMember(oldest.member);
      setHeldCarts(rest);
      playSuccessChime();
      showToast(`Antrean "${oldest.customerNote}" dipanggil kembali`, 'success');
      searchboxRef.current?.focus();
    }
  };

  // Member phone search inside modal
  const handleSearchMember = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = filterOnlyDigits(memberPhoneInput);
    if (!cleanPhone) return;
    const found = db.findMemberByPhone(cleanPhone);
    if (found) {
      setSelectedMember(found);
      setShowMemberModal(false);
      setMemberPhoneInput('');
      playSuccessChime();
      showToast(`Member terhubung: ${found.name} (${found.tier})`, 'success');
      searchboxRef.current?.focus();
    } else {
      playErrorBuzzer();
      alert(`Nomor telepon member "${cleanPhone}" tidak ditemukan!`);
    }
  };

  // Checkout submission
  const handleFinishTransaction = (
    method: PaymentMethod,
    amountPaid: number,
    provider?: string,
    refNum?: string
  ) => {
    if (cartItems.length === 0) return;

    const tx = db.createTransaction(
      activeUser,
      cartItems,
      totals.subtotal,
      totals.discountAmount,
      totals.taxAmount > 0 ? taxRate : 0,
      totals.taxAmount,
      totals.grandTotal,
      {
        method,
        amountPaid,
        change: Math.max(0, amountPaid - totals.grandTotal),
        provider,
        referenceNumber: refNum,
      },
      selectedMember || undefined,
      cartItems.some((i) => i.product.isExclusivePreorder)
    );

    playSuccessChime();
    setCompletedTx(tx);
    setShowReceiptModal(true);
    setShowPayModal(false);
    setShowQRISModal(false);

    // Reset cart
    setCartItems([]);
    setSelectedMember(null);
    setManualDiscountPercent(0);
    setCashGiven(0);
    searchboxRef.current?.focus();
  };

  // Live parsed intent for visual pill in the Searchbox
  const parsedSearchIntent = parseSearchboxInput(searchboxValue);

  // Filtered products list matching searchbox (when searching for product name or SKU)
  const filteredProducts = products.filter((prod) => {
    const matchesCat = selectedCategory === 'Semua' || prod.category === selectedCategory;
    if (!searchboxValue.trim()) return matchesCat;

    // Jika searchbox adalah nama barang atau bukan digit murni
    if (parsedSearchIntent.type === 'PRODUCT_NAME') {
      const q = searchboxValue.toLowerCase();
      const matchesSearch =
        prod.name.toLowerCase().includes(q) ||
        prod.sku.toLowerCase().includes(q) ||
        prod.barcode.includes(q);
      return matchesCat && matchesSearch;
    }

    if (parsedSearchIntent.type === 'PRODUCT_ID') {
      return prod.id === parsedSearchIntent.query || prod.id.startsWith(parsedSearchIntent.query);
    }

    if (parsedSearchIntent.type === 'BARCODE') {
      return prod.barcode.includes(parsedSearchIntent.query);
    }

    return matchesCat;
  });

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-80px)] overflow-hidden">
      {/* Toast Feedback Banner */}
      {feedbackToast && (
        <div
          className={`fixed top-16 right-6 z-50 px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-2xl flex items-center gap-2 animate-bounce transition ${
            feedbackToast.type === 'success'
              ? 'bg-emerald-950 border-emerald-500 text-emerald-200'
              : feedbackToast.type === 'error'
              ? 'bg-rose-950 border-rose-500 text-rose-200'
              : 'bg-indigo-950 border-indigo-500 text-indigo-200'
          }`}
        >
          {feedbackToast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : feedbackToast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          ) : (
            <Sparkles className="w-4 h-4 text-indigo-400" />
          )}
          <span>{feedbackToast.text}</span>
        </div>
      )}

      {/* Mobile View Switcher (Katalog vs Keranjang) */}
      <div className="flex lg:hidden bg-slate-900 border border-slate-800 p-1 rounded-xl shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('catalog')}
          className={`flex-1 py-2 rounded-lg text-xs font-bold transition ${
            mobileTab === 'catalog' ? 'bg-emerald-600 text-white' : 'text-slate-400'
          }`}
        >
          Katalog & Searchbox
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('cart')}
          className={`flex-1 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            mobileTab === 'cart' ? 'bg-emerald-600 text-white' : 'text-slate-400'
          }`}
        >
          <span>Keranjang Kasir</span>
          {cartItems.length > 0 && (
            <span className="px-1.5 py-0.2 bg-white text-slate-950 rounded-full text-[10px] font-black">
              {cartItems.reduce((a, b) => a + b.quantity, 0)}
            </span>
          )}
        </button>
      </div>

      {/* LEFT SECTION: Universal Searchbox & Product Catalog (60-65% width) */}
      <div
        className={`flex-1 flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl ${
          mobileTab === 'cart' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {/* UNIFIED SEARCHBOX: 1 Input Box Menyelesaikan Semua */}
        <div className="p-4 bg-slate-800/90 border-b border-slate-700/80 space-y-2.5">
          <form onSubmit={handleSearchboxSubmit} className="relative w-full">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-emerald-400">
              <Barcode className="w-5 h-5 animate-pulse" />
            </div>

            <input
              id="searchbox"
              name="searchbox"
              ref={searchboxRef}
              type="text"
              value={searchboxValue}
              onChange={(e) => setSearchboxValue(e.target.value)}
              onKeyDown={handleSearchboxKeyDown}
              placeholder="Searchbox: Scan Barcode, Cari Nama, ID Barang (<10 digit), atau Member (MBR...)"
              autoFocus
              autoComplete="off"
              className="w-full pl-11 pr-32 py-3 bg-slate-950 border-2 border-emerald-500 focus:border-emerald-400 focus:ring-4 focus:ring-emerald-500/20 rounded-xl text-white placeholder-slate-400 text-sm font-medium tracking-wide transition shadow-inner"
            />

            {/* Tombol Submit & Indikator Shortcut */}
            <div className="absolute inset-y-0 right-2 flex items-center gap-1.5">
              <button
                type="submit"
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold rounded-lg shadow transition flex items-center gap-1 cursor-pointer"
              >
                <span>Enter</span>
                <CornerDownLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {/* Aturan Real-Time Dynamic Hint & Badges */}
          <div className="flex flex-wrap items-center justify-between text-[11px] gap-2 pt-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {searchboxValue.trim() ? (
                parsedSearchIntent.type === 'MEMBER' ? (
                  <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 font-semibold border border-purple-500/40 flex items-center gap-1">
                    <UserCheck className="w-3 h-3" />
                    [SCAN MEMBER] Awalan MBR Terdeteksi: {parsedSearchIntent.query}
                  </span>
                ) : parsedSearchIntent.type === 'PRODUCT_ID' ? (
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/40 flex items-center gap-1">
                    <Tag className="w-3 h-3" />
                    [ID BARANG DATABASE] &lt; 10 digit: #{parsedSearchIntent.query}
                  </span>
                ) : parsedSearchIntent.type === 'BARCODE' ? (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/40 flex items-center gap-1">
                    <Barcode className="w-3 h-3" />
                    [KODE BARCODE FISIK] {parsedSearchIntent.query.length > 19 ? '> 19 digit' : 'Standar'} ({parsedSearchIntent.query.length} digit)
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/40 flex items-center gap-1">
                    <Search className="w-3 h-3" />
                    [CARI NAMA / SKU] Mencocokkan: "{parsedSearchIntent.query}"
                  </span>
                )
              ) : (
                <div className="text-slate-400 flex items-center gap-2">
                  <span className="font-mono text-emerald-400 font-semibold">1 Input Selesaikan Semua:</span>
                  <span>MBR... (Member) • &lt;10 digit (ID Barang) • &gt;19 digit (Barcode) • Teks (Nama)</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-slate-400 font-mono text-[10px]">
              <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700">F2: Searchbox</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700">Tombol [-] / [↓]: Edit Qty Terakhir</span>
            </div>
          </div>
        </div>

        {/* Categories Bar */}
        <div className="px-4 py-2.5 bg-slate-850 border-b border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700/60'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        <div className="flex-1 p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredProducts.map((product) => {
            const expiry = checkExpiryStatus(product.expiryDate);
            const inCart = cartItems.find((i) => i.product.id === product.id);

            return (
              <div
                key={product.id}
                onClick={() => addToCart(product, 1)}
                className={`relative group flex flex-col justify-between p-3.5 rounded-2xl border transition cursor-pointer select-none ${
                  inCart
                    ? 'bg-emerald-950/20 border-emerald-500/60 ring-1 ring-emerald-500/40'
                    : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700/70 hover:border-slate-600'
                }`}
              >
                {/* Badges & Database ID */}
                <div className="flex items-center justify-between gap-1 mb-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold" title="ID Barang di Database">
                      ID #{product.id}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900/80 text-slate-400 border border-slate-800">
                      {product.locationRack}
                    </span>
                  </div>

                  {product.isExclusivePreorder ? (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      PREORDER
                    </span>
                  ) : expiry.level === 'expired' ? (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      EXPIRED
                    </span>
                  ) : expiry.level === 'critical' ? (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Exp &lt;7h
                    </span>
                  ) : product.stock <= product.minStock ? (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Stok Menipis
                    </span>
                  ) : null}
                </div>

                {/* Product details */}
                <div className="space-y-1">
                  <h4 className="font-semibold text-white text-xs leading-snug line-clamp-2 group-hover:text-emerald-300 transition">
                    {product.name}
                  </h4>
                  <p className="text-[10px] text-slate-400 font-mono flex items-center justify-between">
                    <span title="Barcode">{product.barcode.length > 16 ? `${product.barcode.substring(0, 16)}...` : product.barcode}</span>
                    <span className="text-slate-500">{product.sku}</span>
                  </p>
                </div>

                {/* Price and Cart Qty pill */}
                <div className="mt-3 pt-2 border-t border-slate-700/60 flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="font-bold text-emerald-400 text-sm font-mono">
                      {formatRupiah(product.sellingPrice)}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Sisa: <strong className={product.stock <= 5 ? 'text-amber-400' : 'text-slate-300'}>{product.stock}</strong> {product.unit}
                    </span>
                  </div>

                  {inCart ? (
                    <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center shadow-md">
                      {inCart.quantity}
                    </span>
                  ) : (
                    <span className="w-6 h-6 rounded-lg bg-slate-700 group-hover:bg-emerald-600 text-slate-300 group-hover:text-white flex items-center justify-center transition">
                      <Plus className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT SECTION: Cart, Customer Loyalty & Fast Checkout Panel (35-40% width) */}
      <div
        className={`w-full lg:w-[420px] xl:w-[460px] flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl ${
          mobileTab === 'catalog' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {/* Cashier & Member Bar */}
        <div className="p-3.5 bg-slate-800 border-b border-slate-700/80 space-y-2">
          {/* Cashier badge */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span className="text-xs font-semibold text-slate-200">
                Kasir: <strong className="text-emerald-400">{activeUser.name.split(' ')[0]}</strong> ({activeUser.shift})
              </span>
            </div>
            {heldCarts.length > 0 && (
              <button
                type="button"
                onClick={handleHoldOrRecallCart}
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold hover:bg-amber-500/30 transition animate-pulse cursor-pointer"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                Panggil Antrean ({heldCarts.length})
              </button>
            )}
          </div>

          {/* Member Card / Selector */}
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
            {selectedMember ? (
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 text-slate-950 font-extrabold text-xs flex items-center justify-center shadow-md">
                    {selectedMember.tier[0]}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">{selectedMember.name}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30">
                        {selectedMember.tier} ({selectedMember.discountPercent}%)
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {selectedMember.memberCode} • Saldo: <strong>{selectedMember.points} Poin</strong>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMember(null);
                    searchboxRef.current?.focus();
                  }}
                  className="text-xs text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                >
                  Lepas
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2 text-slate-400 text-xs">
                  <UserCheck className="w-4 h-4 text-slate-500" />
                  <span>Pelanggan Umum (Scan MBR... di searchbox)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMemberModal(true)}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition cursor-pointer"
                >
                  Pilih (F3)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Cart Items Table dengan Timestamp pada Setiap Baris */}
        <div className="flex-1 p-3 overflow-y-auto space-y-2">
          {cartItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
              <ShoppingBag className="w-12 h-12 text-slate-700 mb-3 stroke-[1.5]" />
              <p className="font-semibold text-slate-400 text-sm">Keranjang Belanja Masih Kosong</p>
              <p className="text-xs text-slate-600 mt-1 max-w-[260px]">
                Scan barcode (&gt;19 digit), ketik ID Barang (&lt;10 digit), atau nama barang di searchbox untuk memulai transaksi
              </p>
            </div>
          ) : (
            cartItems.map((item, index) => {
              const unitPrice = item.customPrice ?? item.product.sellingPrice;
              const isLastItem = index === cartItems.length - 1;

              return (
                <div
                  key={item.product.id}
                  className={`p-2.5 rounded-xl border flex flex-col gap-2 transition ${
                    isLastItem
                      ? 'bg-slate-800/90 border-emerald-500/60 ring-1 ring-emerald-500/30'
                      : 'bg-slate-800/80 border-slate-700/80'
                  }`}
                >
                  {/* Top Bar: Name & Timestamp */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold shrink-0">
                        #{item.product.id}
                      </span>
                      <h5 className="font-semibold text-xs text-slate-100 truncate">{item.product.name}</h5>
                    </div>

                    {/* Timestamp per item sesuai aturan: setiap tabel harus disertai timestamp */}
                    <span className="text-[10px] text-slate-400 font-mono shrink-0 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-500" />
                      {item.scannedAt || 'Baru'}
                    </span>
                  </div>

                  {/* Bottom Row: Price, Interactive Quantity Input, Actions */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-700/50">
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                      <span>{formatRupiah(unitPrice)}</span>
                      <span>×</span>
                      <span className="text-emerald-400 font-semibold">{formatRupiah(item.subtotal)}</span>
                    </div>

                    {/* Quantity Control Input (Memenuhi aturan keyboard shortcut kasir) */}
                    <div className="flex items-center gap-1">
                      <div className="flex items-center bg-slate-950 px-1 py-0.5 rounded-lg border border-slate-700 focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-500/30">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, -1)}
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
                          title="Kurangi Qty"
                        >
                          <Minus className="w-3 h-3" />
                        </button>

                        {/* Input Quantity: Enter selects text ready for replacement with new nominal */}
                        <input
                          ref={isLastItem ? lastCartQtyInputRef : undefined}
                          type="text"
                          inputMode="numeric"
                          defaultValue={item.quantity}
                          key={`${item.product.id}-${item.quantity}`}
                          onFocus={(e) => e.target.select()}
                          onKeyDown={(e) => handleCartQtyKeyDown(e, item.product.id)}
                          onBlur={(e) => {
                            const val = parseInt(filterOnlyDigits(e.target.value), 10);
                            if (!isNaN(val) && val > 0 && val !== item.quantity) {
                              setCartQtyDirect(item.product.id, val);
                            }
                          }}
                          className="w-12 text-center bg-transparent text-white font-mono font-bold text-xs focus:outline-none focus:bg-slate-800 rounded"
                          title="Tekan Enter untuk sorot & ganti nominal baru. Tekan Enter lagi untuk simpan."
                        />

                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, 1)}
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
                          title="Tambah Qty"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Delete button */}
                      <button
                        type="button"
                        onClick={() => removeCartItem(item.product.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 transition rounded-lg hover:bg-rose-950/20 cursor-pointer"
                        title="Hapus barang dari keranjang"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Calculation Summary & Quick Action Bar */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 space-y-3">
          {/* Summary rows */}
          <div className="space-y-1.5 text-xs text-slate-400">
            <div className="flex justify-between">
              <span>Subtotal ({totals.totalItemsCount} item)</span>
              <span className="font-mono font-medium text-slate-200">{formatRupiah(totals.subtotal)}</span>
            </div>

            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-rose-400">
                <span>Diskon ({effectiveDiscount}%)</span>
                <span className="font-mono font-medium">-{formatRupiah(totals.discountAmount)}</span>
              </div>
            )}

            <div className="flex justify-between text-slate-400">
              <span>PPN Standar ({taxRate}%)</span>
              <span className="font-mono font-medium">{formatRupiah(totals.taxAmount)}</span>
            </div>

            <div className="flex justify-between items-baseline pt-2 border-t border-slate-800">
              <span className="font-extrabold text-sm text-white">TOTAL AKHIR</span>
              <span className="font-mono font-black text-2xl text-emerald-400">
                {formatRupiah(totals.grandTotal)}
              </span>
            </div>
          </div>

          {/* Quick Action Shortcuts Bar */}
          <div className="grid grid-cols-4 gap-2 pt-1">
            <button
              type="button"
              onClick={handleHoldOrRecallCart}
              disabled={cartItems.length === 0 && heldCarts.length === 0}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 text-[10px] font-semibold transition disabled:opacity-40 cursor-pointer"
            >
              <PauseCircle className="w-4 h-4 mb-1 text-amber-400" />
              Tahan (F9)
            </button>

            <button
              type="button"
              onClick={() => {
                const disc = prompt('Masukkan diskon manual kasir (%):', manualDiscountPercent.toString());
                if (disc !== null) {
                  const cleaned = filterOnlyDigits(disc);
                  setManualDiscountPercent(Number(cleaned) || 0);
                }
              }}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 text-[10px] font-semibold transition cursor-pointer"
            >
              <Percent className="w-4 h-4 mb-1 text-indigo-400" />
              Diskon (F8)
            </button>

            <button
              type="button"
              onClick={() => {
                if (cartItems.length > 0) setShowQRISModal(true);
              }}
              disabled={cartItems.length === 0}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-red-950/40 hover:bg-red-900/40 text-red-300 border border-red-800/60 text-[10px] font-semibold transition disabled:opacity-40 cursor-pointer"
            >
              <QrCode className="w-4 h-4 mb-1 text-red-400" />
              QRIS (F10)
            </button>

            <button
              type="button"
              onClick={clearCart}
              disabled={cartItems.length === 0}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-300 border border-slate-700 text-[10px] font-semibold transition disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 mb-1" />
              Reset
            </button>
          </div>

          {/* Big Pay Button */}
          <button
            type="button"
            onClick={() => setShowPayModal(true)}
            disabled={cartItems.length === 0}
            className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Banknote className="w-5 h-5" />
            <span>BAYAR SEKARANG (F4)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* MODAL: Payment dialog (Tunai, QRIS, E-Wallet, Kartu) */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-800 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
                  <Banknote className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">Pembayaran Transaksi Swalayan</h3>
                  <p className="text-xs text-slate-400 font-mono">Total: {formatRupiah(totals.grandTotal)}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowPayModal(false);
                  searchboxRef.current?.focus();
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700 cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Methods selector tabs */}
            <div className="grid grid-cols-4 p-2 bg-slate-950 border-b border-slate-800 gap-1">
              {(['cash', 'qris', 'ewallet', 'card'] as PaymentMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2 px-1 rounded-xl text-xs font-semibold capitalize transition cursor-pointer ${
                    paymentMethod === m
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  {m === 'cash' ? '💵 Tunai' : m === 'qris' ? '📱 QRIS' : m === 'ewallet' ? '💳 E-Wallet' : '🏦 Kartu EDC'}
                </button>
              ))}
            </div>

            {/* Method body */}
            <div className="p-6 space-y-4">
              {paymentMethod === 'cash' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-400 block mb-1">
                      Jumlah Uang Tunai Diterima (Rp) <span className="text-slate-500">(Hanya Angka)</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={cashGiven ? cashGiven.toString() : ''}
                      onKeyDown={(e) => preventAlphabetKeyDown(e)}
                      onChange={(e) => {
                        const cleaned = filterOnlyDigits(e.target.value);
                        setCashGiven(cleaned ? parseInt(cleaned, 10) : 0);
                      }}
                      placeholder="Masukkan uang diterima..."
                      autoFocus
                      className="w-full p-3 bg-slate-950 border-2 border-emerald-500/60 rounded-xl text-white font-mono text-xl font-bold focus:border-emerald-400"
                    />
                  </div>

                  {/* Quick denominasi buttons */}
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => setCashGiven(totals.grandTotal)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-750 text-emerald-400 font-semibold text-xs border border-slate-700 cursor-pointer"
                    >
                      Uang Pas
                    </button>
                    <button
                      type="button"
                      onClick={() => setCashGiven(50000)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 font-semibold text-xs border border-slate-700 font-mono cursor-pointer"
                    >
                      50.000
                    </button>
                    <button
                      type="button"
                      onClick={() => setCashGiven(100000)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 font-semibold text-xs border border-slate-700 font-mono cursor-pointer"
                    >
                      100.000
                    </button>
                    <button
                      type="button"
                      onClick={() => setCashGiven(200000)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 font-semibold text-xs border border-slate-700 font-mono cursor-pointer"
                    >
                      200.000
                    </button>
                  </div>

                  {/* Kembalian card */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <span className="text-sm text-slate-400">Kembalian:</span>
                    <span
                      className={`font-mono text-2xl font-black ${
                        cashGiven >= totals.grandTotal ? 'text-emerald-400' : 'text-slate-600'
                      }`}
                    >
                      {formatRupiah(changeAmount)}
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === 'qris' && (
                <div className="text-center py-4 space-y-3">
                  <p className="text-sm text-slate-300">
                    Buka QRIS Dinamis interaktif untuk dipindai oleh pelanggan di smartphone.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPayModal(false);
                      setShowQRISModal(true);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm shadow-lg shadow-red-600/30 transition cursor-pointer"
                  >
                    Buka Tampilan QRIS Dinamis
                  </button>
                </div>
              )}

              {paymentMethod === 'ewallet' && (
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-slate-400 block">Pilih Penyedia E-Wallet:</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['GoPay', 'OVO', 'DANA', 'ShopeePay'].map((prov) => (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => setEwalletProvider(prov)}
                        className={`p-3 rounded-xl border text-sm font-bold transition cursor-pointer ${
                          ewalletProvider === prov
                            ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        {prov}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400">
                    Menerima notifikasi instan push-payment terintegrasi ke terminal kasir swalayan.
                  </p>
                </div>
              )}

              {paymentMethod === 'card' && (
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-slate-400 block">Pilih Bank EDC:</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['BCA', 'Mandiri', 'BRI', 'BNI', 'BSI', 'CIMB'].map((bank) => (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setCardBank(bank)}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          cardBank === bank
                            ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        Bank {bank}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400">
                    Gesek atau masukkan kartu Debit/Kredit pada mesin EDC merchant.
                  </p>
                </div>
              )}

              {/* Action Finish Button */}
              {paymentMethod !== 'qris' && (
                <button
                  type="button"
                  disabled={paymentMethod === 'cash' && cashGiven < totals.grandTotal}
                  onClick={() => {
                    handleFinishTransaction(
                      paymentMethod,
                      paymentMethod === 'cash' ? cashGiven : totals.grandTotal,
                      paymentMethod === 'ewallet' ? ewalletProvider : paymentMethod === 'card' ? cardBank : undefined,
                      `REF-${Date.now().toString().slice(-6)}`
                    );
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-emerald-600/30 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Selesaikan Transaksi & Cetak Struk
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Member Lookup Modal */}
      {showMemberModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-800 border-b border-slate-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                Pilih Member Loyalitas Swalayan
              </h3>
              <button
                onClick={() => {
                  setShowMemberModal(false);
                  searchboxRef.current?.focus();
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="p-5 space-y-4">
              <form onSubmit={handleSearchMember} className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={memberPhoneInput}
                  onKeyDown={(e) => preventAlphabetKeyDown(e)}
                  onChange={(e) => setMemberPhoneInput(filterOnlyDigits(e.target.value))}
                  placeholder="Ketik nomor HP member (hanya angka)..."
                  className="w-full pl-3 pr-20 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono focus:border-indigo-500"
                  autoFocus
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Cari HP
                </button>
              </form>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                <p className="text-[11px] font-semibold text-slate-400">Atau Pilih dari Daftar Member:</p>
                {members.map((mem) => (
                  <div
                    key={mem.id}
                    onClick={() => {
                      setSelectedMember(mem);
                      setShowMemberModal(false);
                      playSuccessChime();
                      showToast(`Member terhubung: ${mem.name} (${mem.tier})`, 'success');
                      searchboxRef.current?.focus();
                    }}
                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700/80 flex items-center justify-between cursor-pointer transition"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <strong className="text-xs text-white">{mem.name}</strong>
                        <span className="text-[10px] px-1 rounded bg-amber-500/20 text-amber-300 font-semibold">
                          {mem.tier} ({mem.discountPercent}%)
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {mem.memberCode} • {mem.phone}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-400">{mem.points} Poin</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QRIS Dynamic Payment Modal */}
      {showQRISModal && (
        <QRISPaymentModal
          isOpen={showQRISModal}
          amount={totals.grandTotal}
          invoiceNo={`INV-${Date.now().toString().slice(-6)}`}
          onClose={() => {
            setShowQRISModal(false);
            searchboxRef.current?.focus();
          }}
          onPaymentSuccess={() => {
            setShowQRISModal(false);
            handleFinishTransaction(
              'qris',
              totals.grandTotal,
              'QRIS Dinamis',
              `QRIS-${Date.now().toString().slice(-6)}`
            );
          }}
        />
      )}

      {/* Receipt Modal with Thermal Print & Social Sharing */}
      {showReceiptModal && completedTx && (
        <ReceiptModal
          isOpen={showReceiptModal}
          transaction={completedTx}
          onClose={() => {
            setShowReceiptModal(false);
            setCompletedTx(null);
            searchboxRef.current?.focus();
          }}
        />
      )}
    </div>
  );
};
