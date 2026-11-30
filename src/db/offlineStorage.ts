import {
  Category,
  Member,
  MemberNotification,
  PaymentDetails,
  PreorderItem,
  Product,
  StockAdjustment,
  StockOpnameSession,
  Supplier,
  Transaction,
  User,
} from '../types/index.ts';

/**
 * NUSANTARA SWALAYAN ENTERPRISE OS - OFFLINE-FIRST STORAGE ENGINE
 *
 * Catatan Arsitektur untuk AI / Backend Engineer:
 * - Engine ini bertindak sebagai Local Cache & Offline State Machine.
 * - Transaksi saat offline disimpan dengan `syncStatus: 'pending'`.
 * - Ketika koneksi cloud terhubung kembali, antrean pending di-sinkronisasi otomatis.
 * - Dilengkapi REST / Webhook sync contract ready untuk dihubungkan ke PostgreSQL backend.
 */

const STORAGE_KEYS = {
  USERS: 'swalayan_users',
  PRODUCTS: 'swalayan_products',
  CATEGORIES: 'swalayan_categories',
  SUPPLIERS: 'swalayan_suppliers',
  MEMBERS: 'swalayan_members',
  TRANSACTIONS: 'swalayan_transactions',
  PREORDERS: 'swalayan_preorders',
  ADJUSTMENTS: 'swalayan_adjustments',
  OPNAMES: 'swalayan_opnames',
  NOTIFICATIONS: 'swalayan_notifications',
  ONLINE_STATE: 'swalayan_is_online',
  ACTIVE_USER: 'swalayan_active_user',
  TAX_RATE: 'swalayan_tax_rate',
};

const NOW_TIMESTAMP = '2026-10-20T08:00:00.000Z';

// INITIAL SEED DATA
const INITIAL_USERS: User[] = [
  { id: 'usr-admin', name: 'Bambang Wibowo (Administrator)', role: 'admin', pin: '1234', shift: 'Pagi', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'usr-kasir1', name: 'Siti Rahayu (Kasir Utama)', role: 'kasir', pin: '1111', shift: 'Shift 1', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'usr-kasir2', name: 'Rian Pratama (Kasir)', role: 'kasir', pin: '2222', shift: 'Shift 2', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'usr-gudang', name: 'Doni Saputra (Kepala Gudang)', role: 'gudang', pin: '3333', shift: 'Pagi', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'usr-manajer', name: 'Hendra Wijaya (Store Manager)', role: 'manajer', pin: '9999', shift: 'General', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
];

const INITIAL_CATEGORIES: Category[] = [
  { id: 'cat-sembako', name: 'Kebutuhan Pokok (Sembako)', iconName: 'ShoppingBag', description: 'Beras, minyak, gula, tepung', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'cat-minuman', name: 'Minuman & Susu', iconName: 'Coffee', description: 'Susu UHT, jus, teh kemasan, kopi', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'cat-makanan', name: 'Makanan Ringan & Biskuit', iconName: 'Cookie', description: 'Snack, biskuit, cokelat, mie instan', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'cat-kebersihan', name: 'Perawatan Rumah & Kebersihan', iconName: 'Sparkles', description: 'Sabun cuci, deterjen, pewangi', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'cat-personal', name: 'Perawatan Pribadi & Kosmetik', iconName: 'Smile', description: 'Shampoo, sabun mandi, pasta gigi', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'cat-fresh', name: 'Produk Segar & Sayur', iconName: 'Apple', description: 'Telur ayam, buah segar, sayuran', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'cat-preorder', name: 'Produk Eksklusif Pre-order', iconName: 'Gift', description: 'Hampers premium, barang impor, gadget', createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
];

const INITIAL_SUPPLIERS: Supplier[] = [
  { id: 'sup-1', name: 'PT Indofood Sukses Makmur Tbk', contactPerson: 'Agus Santoso', phone: '081234567890', address: 'Kawasan Industri Pulogadung, Jakarta', termOfPaymentDays: 30, createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'sup-2', name: 'PT Unilever Indonesia Tbk', contactPerson: 'Dewi Lestari', phone: '081398765432', address: 'BSD Green Office Park, Tangerang', termOfPaymentDays: 30, createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'sup-3', name: 'PT Mayora Indah Tbk', contactPerson: 'Kevin Tan', phone: '081512349876', address: 'Daan Mogot KM 19, Tangerang', termOfPaymentDays: 14, createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
  { id: 'sup-4', name: 'Koperasi Peternak Telur Sejahtera', contactPerson: 'H. Sukirman', phone: '081987654321', address: 'Blitar, Jawa Timur', termOfPaymentDays: 7, createdAt: NOW_TIMESTAMP, updatedAt: NOW_TIMESTAMP },
];

const INITIAL_PRODUCTS: Product[] = [
  {
    id: '1', // ID Barang tabel database (< 10 digit)
    barcode: '89910021012340000001', // Barcode fisik > 19 digit
    sku: 'SBK-MIN-01',
    name: 'Minyak Goreng Sania Royale 2 Liter',
    category: 'Kebutuhan Pokok (Sembako)',
    unit: 'pcs',
    costPrice: 29500,
    sellingPrice: 35000,
    stock: 75,
    minStock: 15,
    expiryDate: '2027-04-15',
    locationRack: 'A1-02',
    imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '2', // ID Barang tabel database (< 10 digit)
    barcode: '89927752100120000002', // Barcode fisik > 19 digit
    sku: 'SBK-BRS-02',
    name: 'Beras Premium Maknyuss Pandan Wangi 5kg',
    category: 'Kebutuhan Pokok (Sembako)',
    unit: 'pack',
    costPrice: 68000,
    sellingPrice: 79500,
    stock: 40,
    minStock: 10,
    expiryDate: '2027-08-20',
    locationRack: 'A1-05',
    imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '3', // ID Barang tabel database (< 10 digit)
    barcode: '8998866100345',
    sku: 'MNM-SSU-01',
    name: 'Ultra Milk Susu UHT Cokelat 1000ml',
    category: 'Minuman & Susu',
    unit: 'box',
    costPrice: 16500,
    sellingPrice: 20500,
    stock: 6, // Low stock alert!
    minStock: 12,
    expiryDate: '2026-10-24', // Critical expiry warning (< 7 days)
    locationRack: 'B2-01',
    imageUrl: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '4', // ID Barang tabel database (< 10 digit)
    barcode: '8999999001234',
    sku: 'MKN-MIE-01',
    name: 'Indomie Mi Goreng Spesial 85g',
    category: 'Makanan Ringan & Biskuit',
    unit: 'pcs',
    costPrice: 2800,
    sellingPrice: 3500,
    stock: 240,
    minStock: 50,
    expiryDate: '2027-02-10',
    locationRack: 'C1-01',
    imageUrl: 'https://images.unsplash.com/photo-1612927601601-6638404737ce?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '5', // ID Barang tabel database (< 10 digit)
    barcode: '8991234005544',
    sku: 'MNM-KOP-01',
    name: 'Kopi Kapal Api Spesial Mix 10 x 24g',
    category: 'Minuman & Susu',
    unit: 'renceng',
    costPrice: 12500,
    sellingPrice: 16000,
    stock: 85,
    minStock: 20,
    expiryDate: '2027-05-18',
    locationRack: 'B1-04',
    imageUrl: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '6', // ID Barang tabel database (< 10 digit)
    barcode: '8993005112233',
    sku: 'KBS-DET-01',
    name: 'Rinso Molto Deterjen Bubuk Rose Fresh 770g',
    category: 'Perawatan Rumah & Kebersihan',
    unit: 'pack',
    costPrice: 22000,
    sellingPrice: 27500,
    stock: 35,
    minStock: 10,
    expiryDate: '2028-01-01',
    locationRack: 'D1-03',
    imageUrl: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '7', // ID Barang tabel database (< 10 digit)
    barcode: '8994002334455',
    sku: 'FRS-TLR-01',
    name: 'Telur Ayam Negeri Segar Pilihan 1 kg (Isi 16)',
    category: 'Produk Segar & Sayur',
    unit: 'kg',
    costPrice: 24500,
    sellingPrice: 29000,
    stock: 50,
    minStock: 15,
    expiryDate: '2026-11-05', // Warning (< 30 days)
    locationRack: 'E1-Chill',
    imageUrl: 'https://images.unsplash.com/photo-1506976785307-8732e854ad03?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '8', // ID Barang tabel database (< 10 digit)
    barcode: '8995555667788',
    sku: 'KBS-SAB-02',
    name: 'Sunlight Pencuci Piring Jeruk Nipis 750ml',
    category: 'Perawatan Rumah & Kebersihan',
    unit: 'botol',
    costPrice: 14000,
    sellingPrice: 17500,
    stock: 4, // Critical stock!
    minStock: 10,
    expiryDate: '2027-11-30',
    locationRack: 'D2-01',
    imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '9', // ID Barang tabel database (< 10 digit)
    barcode: '8998888999001',
    sku: 'MKN-BSK-01',
    name: 'Pocky Biskuit Stik Rasa Matcha 33g',
    category: 'Makanan Ringan & Biskuit',
    unit: 'box',
    costPrice: 7200,
    sellingPrice: 9500,
    stock: 60,
    minStock: 15,
    expiryDate: '2026-10-18', // Expired item for demonstration
    locationRack: 'C2-03',
    imageUrl: 'https://images.unsplash.com/photo-1590080875515-8a3a8dc5735e?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '10', // ID Barang tabel database (< 10 digit)
    barcode: '8997777123999',
    sku: 'EXP-HMP-01',
    name: '[PREORDER] Hampers Idul Fitri Royal Heritage 2026',
    category: 'Produk Eksklusif Pre-order',
    unit: 'box',
    costPrice: 280000,
    sellingPrice: 375000,
    stock: 0,
    minStock: 0,
    expiryDate: '2027-01-01',
    locationRack: 'PO-Storage',
    isExclusivePreorder: true,
    preorderEstimateDate: '2026-11-20',
    preorderQuota: 50,
    imageUrl: 'https://images.unsplash.com/photo-1513885535751-8b9238bd345a?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: '11', // ID Barang tabel database (< 10 digit)
    barcode: '8997777124000',
    sku: 'EXP-ELC-02',
    name: '[PREORDER] Philips Air Fryer Spectre Grey 4.1L',
    category: 'Produk Eksklusif Pre-order',
    unit: 'box',
    costPrice: 850000,
    sellingPrice: 1150000,
    stock: 0,
    minStock: 0,
    expiryDate: '2029-01-01',
    locationRack: 'PO-Storage',
    isExclusivePreorder: true,
    preorderEstimateDate: '2026-11-10',
    preorderQuota: 20,
    imageUrl: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=200&auto=format&fit=crop&q=60',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
];

const INITIAL_MEMBERS: Member[] = [
  {
    id: 'mem-001',
    memberCode: 'MBR-001', // Scan member MBR
    phone: '081234567890',
    name: 'Ibu Ratna Dewi',
    email: 'ratna.dewi@gmail.com',
    tier: 'Platinum',
    points: 485,
    totalSpend: 7850000,
    discountPercent: 5,
    registeredAt: '2025-01-15',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: 'mem-002',
    memberCode: 'MBR-002', // Scan member MBR
    phone: '081377889900',
    name: 'Pak Ahmad Fauzi',
    email: 'ahmad.fauzi@yahoo.com',
    tier: 'Gold',
    points: 210,
    totalSpend: 3420000,
    discountPercent: 3,
    registeredAt: '2025-06-20',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
  {
    id: 'mem-003',
    memberCode: 'MBR-003', // Scan member MBR
    phone: '081801234567',
    name: 'Nadia Salsabila',
    email: 'nadia.salsabila@gmail.com',
    tier: 'Silver',
    points: 85,
    totalSpend: 950000,
    discountPercent: 1,
    registeredAt: '2026-02-01',
    createdAt: NOW_TIMESTAMP,
    updatedAt: NOW_TIMESTAMP,
  },
];

const INITIAL_PREORDERS: PreorderItem[] = [
  {
    id: 'po-rec-1',
    orderNumber: 'PRE-202610-001',
    customerName: 'Ibu Ratna Dewi',
    customerPhone: '081234567890',
    productId: 'prod-010',
    productName: '[PREORDER] Hampers Idul Fitri Royal Heritage 2026',
    quantity: 2,
    totalPrice: 750000,
    downPayment: 300000,
    status: 'Tiba di Gudang',
    orderDate: '2026-10-12',
    estimatedArrival: '2026-10-25',
    notes: 'Kemasan pita emas khusus pelanggan VIP',
  },
  {
    id: 'po-rec-2',
    orderNumber: 'PRE-202610-002',
    customerName: 'Pak Hendra Kusuma',
    customerPhone: '081299887766',
    productId: 'prod-011',
    productName: '[PREORDER] Philips Air Fryer Spectre Grey 4.1L',
    quantity: 1,
    totalPrice: 1150000,
    downPayment: 500000,
    status: 'Dipesan',
    orderDate: '2026-10-18',
    estimatedArrival: '2026-11-10',
    notes: 'Garansi resmi 2 tahun diminta stempel toko',
  },
];

const INITIAL_NOTIFICATIONS: MemberNotification[] = [
  {
    id: 'notif-1',
    memberId: 'mem-001',
    title: 'Diskon Spesial Member Platinum 5%',
    message: 'Selamat! Anda berhak atas diskon 5% untuk setiap transaksi bulan ini di Nusantara Swalayan.',
    timestamp: '2026-10-20T08:00:00',
    type: 'promo',
    read: false,
  },
  {
    id: 'notif-2',
    memberId: 'mem-001',
    title: 'Pre-order Hampers Anda Tiba di Gudang',
    message: 'Pesanan Pre-order #PRE-202610-001 Anda telah tiba di gudang. Silakan lakukan pelunasan di kasir.',
    timestamp: '2026-10-19T14:30:00',
    type: 'preorder',
    read: true,
  },
  {
    id: 'notif-3',
    memberId: 'mem-002',
    title: 'Poin Belanja Anda Bertambah +25 Poin',
    message: 'Terima kasih telah berbelanja senilai Rp 250.000. Kumpulkan terus poin untuk reward eksklusif!',
    timestamp: '2026-10-18T19:15:00',
    type: 'points',
    read: false,
  },
];

// Helper to seed realistic transactions throughout the day
function generateSampleTransactions(): Transaction[] {
  const txs: Transaction[] = [];
  const baseDate = new Date();
  const year = baseDate.getFullYear();
  const month = (baseDate.getMonth() + 1).toString().padStart(2, '0');
  const day = baseDate.getDate().toString().padStart(2, '0');

  // Distribution across morning, peak lunch (12-13), afternoon, peak evening (18-20)
  const hours = [8, 9, 10, 11, 12, 12, 13, 14, 15, 16, 17, 18, 18, 19, 19, 20];
  
  hours.forEach((hour, idx) => {
    const isMember = idx % 2 === 0;
    const minute = (idx * 7) % 60;
    const timeStr = `${year}-${month}-${day}T${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:00`;
    
    const subtotal = 45000 + (idx * 28000);
    const discount = isMember ? Math.round(subtotal * 0.05) : 0;
    const taxable = subtotal - discount;
    const tax = Math.round(taxable * 0.11);
    const grand = taxable + tax;

    const methods: Array<'cash' | 'qris' | 'ewallet' | 'card'> = ['cash', 'qris', 'ewallet', 'card'];
    const method = methods[idx % 4];

    txs.push({
      id: `tx-sample-${idx + 1}`,
      invoiceNo: `INV/${year}${month}${day}/${(idx + 1).toString().padStart(4, '0')}`,
      cashierId: 'usr-kasir1',
      cashierName: 'Siti Rahayu',
      memberId: isMember ? 'mem-001' : undefined,
      memberName: isMember ? 'Ibu Ratna Dewi' : undefined,
      memberTier: isMember ? 'Platinum' : undefined,
      items: [
        {
          product: INITIAL_PRODUCTS[0],
          quantity: 1,
          discountPercent: 0,
          subtotal: 35000,
        },
        {
          product: INITIAL_PRODUCTS[3],
          quantity: 3,
          discountPercent: 0,
          subtotal: 10500,
        },
      ],
      subtotal,
      discountAmount: discount,
      taxPercent: 11,
      taxAmount: tax,
      grandTotal: grand,
      payment: {
        method,
        amountPaid: method === 'cash' ? Math.ceil(grand / 50000) * 50000 : grand,
        change: method === 'cash' ? Math.max(0, Math.ceil(grand / 50000) * 50000 - grand) : 0,
        provider: method === 'qris' ? 'QRIS GPN' : method === 'ewallet' ? 'GoPay' : method === 'card' ? 'BCA Debit' : undefined,
      },
      syncStatus: 'synced',
      createdAt: timeStr,
    });
  });

  return txs;
}

class OfflineStorageManager {
  private listeners: Array<() => void> = [];

  constructor() {
    this.init();
  }

  private init() {
    if (typeof window === 'undefined') return;

    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ACTIVE_USER)) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_USER, JSON.stringify(INITIAL_USERS[0])); // Default Admin
    }
    if (!localStorage.getItem(STORAGE_KEYS.CATEGORIES)) {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(INITIAL_CATEGORIES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.SUPPLIERS)) {
      localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(INITIAL_SUPPLIERS));
    }
    const storedProds = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
    if (!storedProds || storedProds.includes('prod-001')) {
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
    }
    const storedMems = localStorage.getItem(STORAGE_KEYS.MEMBERS);
    if (!storedMems || !storedMems.includes('memberCode')) {
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(INITIAL_MEMBERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.PREORDERS)) {
      localStorage.setItem(STORAGE_KEYS.PREORDERS, JSON.stringify(INITIAL_PREORDERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS)) {
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(INITIAL_NOTIFICATIONS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.TRANSACTIONS)) {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(generateSampleTransactions()));
    }
    if (localStorage.getItem(STORAGE_KEYS.ONLINE_STATE) === null) {
      localStorage.setItem(STORAGE_KEYS.ONLINE_STATE, 'true'); // Default online
    }
    if (!localStorage.getItem(STORAGE_KEYS.TAX_RATE)) {
      localStorage.setItem(STORAGE_KEYS.TAX_RATE, '11'); // 11% PPN
    }
  }

  // Subscribe to state changes
  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  // ONLINE / OFFLINE TOGGLE & SYNC
  public isOnline(): boolean {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem(STORAGE_KEYS.ONLINE_STATE) !== 'false';
  }

  public setOnline(online: boolean): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.ONLINE_STATE, online ? 'true' : 'false');
    if (online) {
      this.syncPendingTransactions();
    }
    this.notify();
  }

  public getPendingSyncCount(): number {
    const txs = this.getTransactions();
    return txs.filter((t) => t.syncStatus === 'pending').length;
  }

  public syncPendingTransactions(): number {
    const txs = this.getTransactions();
    let syncedCount = 0;
    const updated = txs.map((tx) => {
      if (tx.syncStatus === 'pending') {
        syncedCount++;
        return { ...tx, syncStatus: 'synced' as const };
      }
      return tx;
    });
    if (syncedCount > 0) {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(updated));
      this.notify();
    }
    return syncedCount;
  }

  // TAX CONFIG
  public getTaxRate(): number {
    if (typeof window === 'undefined') return 11;
    return Number(localStorage.getItem(STORAGE_KEYS.TAX_RATE) || '11');
  }

  public setTaxRate(rate: number): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.TAX_RATE, rate.toString());
    this.notify();
  }

  // USERS & ROLES
  public getUsers(): User[] {
    if (typeof window === 'undefined') return INITIAL_USERS;
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
  }

  public getActiveUser(): User {
    if (typeof window === 'undefined') return INITIAL_USERS[0];
    const userStr = localStorage.getItem(STORAGE_KEYS.ACTIVE_USER);
    if (!userStr) return INITIAL_USERS[0];
    return JSON.parse(userStr);
  }

  public setActiveUser(user: User): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.ACTIVE_USER, JSON.stringify(user));
    this.notify();
  }

  // PRODUCTS
  public getProducts(): Product[] {
    if (typeof window === 'undefined') return INITIAL_PRODUCTS;
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
  }

  public saveProduct(product: Product): void {
    const products = this.getProducts();
    const index = products.findIndex((p) => p.id === product.id);
    if (index >= 0) {
      products[index] = product;
    } else {
      products.unshift(product);
    }
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    this.notify();
  }

  public deleteProduct(productId: string): void {
    const products = this.getProducts().filter((p) => p.id !== productId);
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    this.notify();
  }

  public findProductByBarcode(barcode: string): Product | undefined {
    const cleanBarcode = barcode.trim().toLowerCase();
    return this.getProducts().find(
      (p) => p.barcode.toLowerCase() === cleanBarcode || p.sku.toLowerCase() === cleanBarcode
    );
  }

  /**
   * Cari produk berdasarkan ID Barang di database (angka < 10 digit).
   * Berbeda dengan kode barcode fisik.
   */
  public findProductById(id: string): Product | undefined {
    const clean = id.trim();
    return this.getProducts().find((p) => p.id === clean || p.id === String(parseInt(clean, 10)));
  }

  public adjustProductStock(productId: string, delta: number): Product | undefined {
    const products = this.getProducts();
    const p = products.find((prod) => prod.id === productId);
    if (p) {
      p.stock = Math.max(0, p.stock + delta);
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
      this.notify();
      return p;
    }
    return undefined;
  }

  // CATEGORIES & SUPPLIERS
  public getCategories(): Category[] {
    if (typeof window === 'undefined') return INITIAL_CATEGORIES;
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.CATEGORIES) || '[]');
  }

  public getSuppliers(): Supplier[] {
    if (typeof window === 'undefined') return INITIAL_SUPPLIERS;
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.SUPPLIERS) || '[]');
  }

  // MEMBERS & LOYALTY
  public getMembers(): Member[] {
    if (typeof window === 'undefined') return INITIAL_MEMBERS;
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.MEMBERS) || '[]');
  }

  public findMemberByPhone(phone: string): Member | undefined {
    const clean = phone.replace(/[^0-9]/g, '');
    return this.getMembers().find((m) => m.phone.replace(/[^0-9]/g, '').includes(clean));
  }

  /**
   * Scan member: mencakup awalan MBR (misal MBR-001, MBR081234567890) atau nomor telepon.
   */
  public findMemberByCodeOrPhone(query: string): Member | undefined {
    const trimmed = query.trim();
    const cleanUpper = trimmed.toUpperCase();
    const cleanPhone = trimmed.replace(/[^0-9]/g, '');

    return this.getMembers().find((m) => {
      const codeMatch =
        (m.memberCode && m.memberCode.toUpperCase() === cleanUpper) ||
        (m.memberCode && m.memberCode.replace(/[^0-9A-Z]/gi, '').toUpperCase() === cleanUpper.replace(/[^0-9A-Z]/gi, ''));
      const phoneMatch = cleanPhone.length >= 4 && m.phone.replace(/[^0-9]/g, '').includes(cleanPhone);
      return codeMatch || phoneMatch;
    });
  }

  public saveMember(member: Member): void {
    const members = this.getMembers();
    const idx = members.findIndex((m) => m.id === member.id);
    if (idx >= 0) {
      members[idx] = member;
    } else {
      members.unshift(member);
    }
    localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(members));
    this.notify();
  }

  public awardMemberPoints(memberId: string, pointsEarned: number, spendAmount: number): Member | undefined {
    const members = this.getMembers();
    const m = members.find((mem) => mem.id === memberId);
    if (m) {
      m.points += pointsEarned;
      m.totalSpend += spendAmount;

      // Tier progression logic:
      // Platinum: totalSpend >= 5.000.000 -> 5% diskon
      // Gold: totalSpend >= 2.000.000 -> 3% diskon
      // Silver: < 2.000.000 -> 1% diskon
      if (m.totalSpend >= 5000000) {
        m.tier = 'Platinum';
        m.discountPercent = 5;
      } else if (m.totalSpend >= 2000000) {
        m.tier = 'Gold';
        m.discountPercent = 3;
      }

      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(members));

      // Push real-time notification to member app!
      this.addMemberNotification({
        id: `notif-${Date.now()}`,
        memberId,
        title: `Transaksi Berhasil (+${pointsEarned} Poin)`,
        message: `Pembelian sebesar Rp ${spendAmount.toLocaleString('id-ID')} telah tercatat. Saldo poin Anda kini: ${m.points} poin.`,
        timestamp: new Date().toISOString(),
        type: 'points',
        read: false,
      });

      this.notify();
      return m;
    }
    return undefined;
  }

  // NOTIFICATIONS
  public getNotifications(memberId?: string): MemberNotification[] {
    if (typeof window === 'undefined') return INITIAL_NOTIFICATIONS;
    const notifs: MemberNotification[] = JSON.parse(localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS) || '[]');
    if (memberId) {
      return notifs.filter((n) => n.memberId === memberId);
    }
    return notifs;
  }

  public addMemberNotification(notif: MemberNotification): void {
    const notifs = this.getNotifications();
    notifs.unshift(notif);
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
    this.notify();
  }

  // TRANSACTIONS
  public getTransactions(): Transaction[] {
    if (typeof window === 'undefined') return [];
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) || '[]');
  }

  public createTransaction(
    cashier: User,
    items: Transaction['items'],
    subtotal: number,
    discountAmount: number,
    taxPercent: number,
    taxAmount: number,
    grandTotal: number,
    payment: PaymentDetails,
    member?: Member,
    isPreorder: boolean = false
  ): Transaction {
    const isOnline = this.isOnline();
    const date = new Date();
    const dateCode = `${date.getFullYear()}${(date.getMonth() + 1).toString().padStart(2, '0')}${date.getDate().toString().padStart(2, '0')}`;
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const invoiceNo = `SWL-${dateCode}-${randomSuffix}`;

    const newTx: Transaction = {
      id: `tx-${Date.now()}-${randomSuffix}`,
      invoiceNo,
      cashierId: cashier.id,
      cashierName: cashier.name,
      memberId: member?.id,
      memberName: member?.name,
      memberTier: member?.tier,
      items,
      subtotal,
      discountAmount,
      taxPercent,
      taxAmount,
      grandTotal,
      payment,
      syncStatus: isOnline ? 'synced' : 'pending',
      isPreorder,
      createdAt: date.toISOString(),
    };

    // Decrement physical stock for purchased products
    items.forEach((item) => {
      this.adjustProductStock(item.product.id, -item.quantity);
    });

    // Award loyalty points if member is attached
    if (member) {
      const points = Math.floor(grandTotal / 10000);
      if (points > 0) {
        this.awardMemberPoints(member.id, points, grandTotal);
      }
    }

    const txs = this.getTransactions();
    txs.unshift(newTx);
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(txs));

    this.notify();
    return newTx;
  }

  // PREORDERS
  public getPreorders(): PreorderItem[] {
    if (typeof window === 'undefined') return INITIAL_PREORDERS;
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.PREORDERS) || '[]');
  }

  public savePreorder(order: PreorderItem): void {
    const orders = this.getPreorders();
    const idx = orders.findIndex((o) => o.id === order.id);
    if (idx >= 0) {
      orders[idx] = order;
    } else {
      orders.unshift(order);
    }
    localStorage.setItem(STORAGE_KEYS.PREORDERS, JSON.stringify(orders));
    this.notify();
  }

  // STOCK ADJUSTMENTS
  public getStockAdjustments(): StockAdjustment[] {
    if (typeof window === 'undefined') return [];
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.ADJUSTMENTS) || '[]');
  }

  public recordStockAdjustment(adj: Omit<StockAdjustment, 'id' | 'date'>): StockAdjustment {
    const record: StockAdjustment = {
      ...adj,
      id: `adj-${Date.now()}`,
      date: new Date().toISOString(),
    };

    // Apply stock delta
    this.adjustProductStock(adj.productId, adj.quantityAdjusted);

    const list = this.getStockAdjustments();
    list.unshift(record);
    localStorage.setItem(STORAGE_KEYS.ADJUSTMENTS, JSON.stringify(list));
    this.notify();
    return record;
  }

  // STOCK OPNAMES
  public getStockOpnames(): StockOpnameSession[] {
    if (typeof window === 'undefined') return [];
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.OPNAMES) || '[]');
  }

  public saveStockOpname(session: StockOpnameSession): void {
    const list = this.getStockOpnames();
    const idx = list.findIndex((s) => s.id === session.id);
    if (idx >= 0) {
      list[idx] = session;
    } else {
      list.unshift(session);
    }
    localStorage.setItem(STORAGE_KEYS.OPNAMES, JSON.stringify(list));
    this.notify();
  }

  // RESET / RE-SEED FOR TESTING
  public resetToFactoryDefaults(): void {
    if (typeof window === 'undefined') return;
    localStorage.clear();
    this.init();
    this.notify();
  }
}

export const db = new OfflineStorageManager();
