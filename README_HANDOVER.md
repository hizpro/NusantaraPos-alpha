# NUSANTARA SWALAYAN ENTERPRISE OS - DOKUMENTASI HANDOVER & PANDUAN PRODUKSI

Dokumen ini ditujukan untuk **AI asisten, AI agent, atau Software Engineer selanjutnya** yang akan melanjutkan atau mengimplementasikan sistem ini dari fase prototipe/mockup ke **Production-Ready Enterprise Environment**.

---

## 1. Arsitektur Inti & Struktur Direktori

Sistem ini didesain dengan konsep **Offline-First Resilience**, di mana kasir dan staf gudang tetap dapat beroperasi tanpa jaringan internet, dan transaksi secara otomatis diantrekan lalu disinkronkan ke PostgreSQL Cloud ketika koneksi pulih.

```
/
├── src/
│   ├── types/index.ts                  # Kontrak TypeScript (User, Product, Member, Transaction, StockOpname, dll)
│   ├── utils/
│   │   ├── posCalculations.ts          # Pure logic terisolasi (PPN 11%, Tier Member, Laba Rugi, Jam Ramai)
│   │   ├── posCalculations.test.ts     # Unit testing menggunakan native Node.js test runner (node:test)
│   │   └── audioBeep.ts                # Audio synthesizer Web Audio API untuk scanner barcode kasir & notifikasi
│   ├── db/
│   │   ├── schema.sql                  # Skema DDL Relasional PostgreSQL lengkap (dengan indeks, ENUM, trigger)
│   │   └── offlineStorage.ts           # State machine offline-first, antrean pending transaksi & seed data
│   ├── components/
│   │   ├── Navbar.tsx                  # Switcher 4 role (Admin, Kasir, Gudang, Manajer) & status sinkronisasi
│   │   ├── pos/
│   │   │   ├── POSCashierView.tsx      # Terminal kasir berkecepatan tinggi, barcode scanner & shortcut keyboard
│   │   │   ├── QRISPaymentModal.tsx    # Generator QRIS dinamis EMVCo & simulasi webhook pembayaran
│   │   │   └── ReceiptModal.tsx        # Struk Thermal POS (58mm/80mm), kirim WhatsApp & Telegram otomatis
│   │   ├── inventory/
│   │   │   └── WarehouseView.tsx       # Master barang, tracking kedaluwarsa, stock opname barcode & adjust stok
│   │   ├── manager/
│   │   │   └── ManagerAnalyticsView.tsx# Dasbor Laba Rugi akurat, analisa jam ramai/sepi, pajak PPN & ekspor Excel/PDF
│   │   ├── member/
│   │   │   └── MemberAppSimulation.tsx # Simulasi aplikasi smartphone pelanggan (Loyalitas, Promo, Pre-order, e-Struk)
│   │   └── common/
│   │       ├── KeyboardShortcutModal.tsx# Panduan F1-F10 POS
│   │       └── BluetoothPrinterModal.tsx# Web Bluetooth API & thermal printer ESC/POS
│   ├── App.tsx                         # Root applet & role-based routing
│   └── index.css                       # Styling Tailwind v4 & print CSS struk thermal
```

---

## 2. Empat Hak Akses Pengguna (Role-Based Access Control)

1. **Admin** (`role: 'admin'`):
   - Akses penuh ke seluruh modul sistem (POS Kasir, Gudang, Analitik Manajer, Audit Log, dan Manajemen Akun).
   - Akses konfigurasi pajak (PPN 11% / 12%) dan sinkronisasi basis data.
2. **Kasir** (`role: 'kasir'`):
   - Akses langsung ke modul POS Kasir.
   - Shortcut keyboard ergonomis (F1 Bantuan, F2 Cari Barcode, F3 Member, F4 Bayar, F8 Diskon, F9 Hold/Recall Bill, F10 QRIS).
   - Cetak struk Bluetooth Thermal 58mm/80mm dan kirim e-struk otomatis via WhatsApp & Telegram.
3. **Gudang** (`role: 'gudang'`):
   - Manajemen Master Barang, Supplier, dan Kategori.
   - Pelacakan Barang Kedaluwarsa (Expired, Kritis < 7 hari, Warning < 30 hari).
   - Stock Opname Barcode (simulasi Android scanner di rak toko).
   - Form Penyesuaian Stok (Adjust) dengan alasan audit: Rusak, Hilang/Selisih, Kedaluwarsa, Sample Promosi.
   - Restock Purchase Order (PO) untuk barang di bawah stok minimum.
4. **Manajer** (`role: 'manajer'`):
   - Dasbor Analitik Real-time & Laporan Laba Rugi Akurat (P&L Income Statement: Gross Revenue, HPP, Beban Operasional, Laba Bersih).
   - Analisis Jam-Jam Ramai vs Jam Sepi (Peak Hours & Quiet Hours) untuk efisiensi staf kasir & jadwal flash sale.
   - Laporan Pajak Standar Indonesia (PPN Keluaran, PPN Masukan, DPP, status SPT Masa PPN).
   - Analisa Loyalitas Member (Retensi, Top 5 Spenders, Kontribusi Omzet).
   - Ekspor data ke format Microsoft Excel (.csv) dan cetak PDF.

---

## 3. Langkah Migrasi ke Production dengan PostgreSQL

Skema basis data relasional telah disiapkan di `src/db/schema.sql`.

### Cara Deploy PostgreSQL:
1. Jalankan migrasi di server PostgreSQL:
   ```bash
   psql -U postgres -h localhost -d swalayan_db -f src/db/schema.sql
   ```
2. Hubungkan ORM (Drizzle ORM atau Prisma) dengan konfigurasi pool:
   ```ts
   import { Pool } from 'pg';
   export const pool = new Pool({
     connectionString: process.env.DATABASE_URL,
     max: 20,
     idleTimeoutMillis: 30000,
   });
   ```
3. Endpoint API Sinkronisasi Transaksi Offline-to-Cloud (`POST /api/v1/sync/transactions`):
   ```json
   {
     "batch": [
       {
         "id": "tx-123456",
         "invoiceNo": "SWL-20261020-1001",
         "cashierId": "usr-kasir1",
         "items": [...],
         "subtotal": 150000,
         "taxAmount": 16500,
         "grandTotal": 166500,
         "payment": { "method": "qris", "amountPaid": 166500 }
       }
     ]
   }
   ```
   *Catatan*: Gunakan pola `INSERT INTO transactions ... ON CONFLICT (invoice_no) DO NOTHING;` untuk idempoten sinkronisasi transaksi dari kasir offline.

---

## 4. Integrasi Hardware POS

1. **Barcode Scanner (USB / Wireless 2.4GHz / Bluetooth)**:
   - Barcode scanner mengirimkan input keyboard yang diakhiri karakter `\n` (Enter/Carriage Return).
   - Form scanner di `POSCashierView.tsx` mendengarkan `onSubmit` dan otomatis menambahkan produk atau menaikkan kuantiti dengan audio beep `playBarcodeBeep()`.
2. **Printer Thermal Kasir (ESC/POS 58mm / 80mm)**:
   - Terintegrasi dengan Web Bluetooth API (`navigator.bluetooth`) dan CSS Print `@media print` khusus struk thermal tanpa dialog browser berlebih.
3. **QRIS Dinamis**:
   - Menghasilkan kode QR standar EMVCo GPN nasional Indonesia. Di lingkungan produksi, hubungkan dengan webhook penyedia payment gateway (seperti Midtrans, Xendit, atau DOKU) pada endpoint `POST /api/v1/webhooks/qris`.

---

## 5. Menjalankan Unit Test

Untuk memverifikasi logika finansial, diskon tier member, dan analisis jam ramai:
```bash
node --test src/utils/posCalculations.test.ts
```
