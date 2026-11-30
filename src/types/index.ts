export type UserRole = 'admin' | 'kasir' | 'gudang' | 'manajer';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  pin: string;
  avatar?: string;
  shift?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProductUnit = 'pcs' | 'pack' | 'box' | 'kg' | 'botol' | 'kaleng' | 'dus' | 'renceng';

export interface Product {
  id: string;           // ID unik pada tabel barang di database (angka < 10 digit, misal: "1", "2", "101")
  barcode: string;      // Kode barcode fisik (angka 13 digit atau full angka > 19 digit)
  sku: string;
  name: string;
  category: string;
  unit: ProductUnit;
  costPrice: number;    // Harga Modal / HPP
  sellingPrice: number; // Harga Jual
  stock: number;        // Stok Fisik
  minStock: number;     // Batas Minimum Stok
  expiryDate: string;   // YYYY-MM-DD
  locationRack: string; // Lokasi Rak (misal: "A1-03")
  isExclusivePreorder?: boolean;
  preorderEstimateDate?: string;
  preorderQuota?: number;
  imageUrl?: string;
  createdAt: string;    // Timestamp pembuatan
  updatedAt: string;    // Timestamp pembaruan
}

export interface Category {
  id: string;
  name: string;
  iconName?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  address: string;
  termOfPaymentDays: number;
  createdAt: string;
  updatedAt: string;
}

export type MemberTier = 'Silver' | 'Gold' | 'Platinum';

export interface Member {
  id: string;
  memberCode: string;   // Kode member unik diawali MBR, misal "MBR-001", "MBR081234567890"
  phone: string;
  name: string;
  email: string;
  tier: MemberTier;
  points: number;
  totalSpend: number;
  discountPercent: number; // Diskon member otomatis
  registeredAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  discountPercent: number;
  customPrice?: number;
  subtotal: number;
  notes?: string;
  scannedAt?: string; // Timestamp saat barang di-scan/dimasukkan ke keranjang kasir
}

export type PaymentMethod = 'cash' | 'qris' | 'ewallet' | 'card';

export interface PaymentDetails {
  method: PaymentMethod;
  amountPaid: number;
  change: number;
  provider?: string;     // Misal: 'GoPay' | 'OVO' | 'BCA' | 'Mandiri'
  referenceNumber?: string;
  qrisRef?: string;
}

export interface Transaction {
  id: string;
  invoiceNo: string;
  cashierId: string;
  cashierName: string;
  memberId?: string;
  memberName?: string;
  memberTier?: MemberTier;
  items: CartItem[];
  subtotal: number;
  discountAmount: number;
  taxPercent: number;    // PPN 11% / 12%
  taxAmount: number;
  grandTotal: number;
  payment: PaymentDetails;
  syncStatus: 'synced' | 'pending';
  isPreorder?: boolean;
  createdAt: string;     // ISO Timestamp
  updatedAt: string;     // ISO Timestamp
}

export interface PreorderItem {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  productId: string;
  productName: string;
  quantity: number;
  totalPrice: number;
  downPayment: number;
  status: 'Dipesan' | 'Tiba di Gudang' | 'Siap Diambil' | 'Selesai' | 'Dibatalkan';
  orderDate: string;
  estimatedArrival: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StockOpnameItem {
  productId: string;
  productName: string;
  barcode: string;
  systemStock: number;
  physicalStock: number;
  variance: number;
  unit: string;
  notes?: string;
}

export interface StockOpnameSession {
  id: string;
  date: string;
  auditorName: string;
  status: 'Draft' | 'Finalized';
  items: StockOpnameItem[];
  totalVarianceCount: number;
  createdAt: string;
  updatedAt: string;
}

export type AdjustmentReason = 'Barang Rusak' | 'Hilang / Selisih Fisik' | 'Kedaluwarsa' | 'Sample / Promosi' | 'Lainnya';

export interface StockAdjustment {
  id: string;
  productId: string;
  productName: string;
  date: string;
  quantityAdjusted: number; // + / -
  reason: AdjustmentReason;
  notes: string;
  userId: string;
  userName: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrderItem {
  productId: string;
  productName: string;
  quantity: number;
  costPrice: number;
  total: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  date: string;
  status: 'Draft' | 'Dikirim' | 'Diterima' | 'Lunas';
  items: PurchaseOrderItem[];
  grandTotal: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemberNotification {
  id: string;
  memberId: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'transaction' | 'promo' | 'points' | 'preorder';
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HourlyTrafficData {
  hour: string; // e.g., "08:00", "09:00"
  transactionsCount: number;
  totalOmzet: number;
  isPeak: boolean;
  isQuiet: boolean;
}
