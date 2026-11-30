-- ============================================================================
-- NUSANTARA SWALAYAN ENTERPRISE OS - PRODUCTION POSTGRESQL SCHEMA (DDL)
-- ============================================================================
-- Catatan untuk Pengembang / AI Selanjutnya:
-- File ini adalah skema basis data PostgreSQL relasional lengkap untuk Nusantara Swalayan.
-- Fitur yang dicakup:
-- 1. Multi-role authentication (Admin, Kasir, Gudang, Manajer)
-- 2. Master barang dengan pelacakan kedaluwarsa & barcode scanner indexing
-- 3. Point of Sale & transaksi kasir dengan PPN 11%/12% dan audit trail
-- 4. Sistem loyalitas member bertingkat (Silver, Gold, Platinum) & poin reward
-- 5. Stock opname & penyesuaian stok (rusak, hilang, kedaluwarsa, sample)
-- 6. Sistem preorder produk eksklusif & pelunasan
-- 7. Antrean sinkronisasi offline-first (sync queue)
-- ============================================================================

-- 1. ENUM TYPES
CREATE TYPE user_role_enum AS ENUM ('admin', 'kasir', 'gudang', 'manajer');
CREATE TYPE product_unit_enum AS ENUM ('pcs', 'pack', 'box', 'kg', 'botol', 'kaleng', 'dus', 'renceng');
CREATE TYPE member_tier_enum AS ENUM ('Silver', 'Gold', 'Platinum');
CREATE TYPE payment_method_enum AS ENUM ('cash', 'qris', 'ewallet', 'card');
CREATE TYPE sync_status_enum AS ENUM ('synced', 'pending');
CREATE TYPE adjustment_reason_enum AS ENUM ('Barang Rusak', 'Hilang / Selisih Fisik', 'Kedaluwarsa', 'Sample / Promosi', 'Lainnya');
CREATE TYPE preorder_status_enum AS ENUM ('Dipesan', 'Tiba di Gudang', 'Siap Diambil', 'Selesai', 'Dibatalkan');

-- 2. USERS & ROLES
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    role user_role_enum NOT NULL DEFAULT 'kasir',
    pin_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(32),
    avatar_url TEXT,
    shift VARCHAR(32) DEFAULT 'Pagi',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. CATEGORIES
CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    icon_name VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. SUPPLIERS
CREATE TABLE IF NOT EXISTS suppliers (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    contact_person VARCHAR(100),
    phone VARCHAR(32) NOT NULL,
    address TEXT,
    term_of_payment_days INT NOT NULL DEFAULT 30,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. PRODUCTS (MASTER DATA BARANG)
CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(64) PRIMARY KEY, -- ID unik pada tabel barang di database (< 10 digit)
    barcode VARCHAR(64) NOT NULL UNIQUE, -- Kode barcode fisik (13 digit atau > 19 digit)
    sku VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category_id VARCHAR(64) REFERENCES categories(id) ON DELETE SET NULL,
    unit product_unit_enum NOT NULL DEFAULT 'pcs',
    cost_price NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    selling_price NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    stock INT NOT NULL DEFAULT 0,
    min_stock INT NOT NULL DEFAULT 5,
    expiry_date DATE NOT NULL,
    location_rack VARCHAR(64) DEFAULT 'A1-01',
    is_exclusive_preorder BOOLEAN DEFAULT FALSE,
    preorder_estimate_date DATE,
    preorder_quota INT,
    image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index untuk pencarian barcode super cepat saat scanning di POS kasir
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products (barcode);
CREATE INDEX IF NOT EXISTS idx_products_expiry_date ON products (expiry_date);
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category_id);

-- 6. CUSTOMER MEMBERS & LOYALTY
CREATE TABLE IF NOT EXISTS members (
    id VARCHAR(64) PRIMARY KEY,
    member_code VARCHAR(64) NOT NULL UNIQUE, -- Diawali MBR, misal MBR-001, MBR081234567890
    phone VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(120),
    tier member_tier_enum NOT NULL DEFAULT 'Silver',
    points INT NOT NULL DEFAULT 0,
    total_spend NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_members_code ON members (member_code);
CREATE INDEX IF NOT EXISTS idx_members_phone ON members (phone);

-- 7. TRANSACTIONS (PENJUALAN & POS)
CREATE TABLE IF NOT EXISTS transactions (
    id VARCHAR(64) PRIMARY KEY,
    invoice_no VARCHAR(64) NOT NULL UNIQUE,
    cashier_id VARCHAR(64) REFERENCES users(id) ON DELETE RESTRICT,
    member_id VARCHAR(64) REFERENCES members(id) ON DELETE SET NULL,
    subtotal NUMERIC(15, 2) NOT NULL,
    discount_amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    tax_percent NUMERIC(5, 2) NOT NULL DEFAULT 11.00, -- PPN 11% / 12%
    tax_amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(15, 2) NOT NULL,
    payment_method payment_method_enum NOT NULL,
    payment_provider VARCHAR(64),
    reference_number VARCHAR(120),
    amount_paid NUMERIC(15, 2) NOT NULL,
    change_amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    sync_status sync_status_enum NOT NULL DEFAULT 'synced',
    is_preorder BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions (created_at);
CREATE INDEX IF NOT EXISTS idx_transactions_cashier ON transactions (cashier_id);
CREATE INDEX IF NOT EXISTS idx_transactions_member ON transactions (member_id);

-- 8. TRANSACTION ITEMS
CREATE TABLE IF NOT EXISTS transaction_items (
    id VARCHAR(64) PRIMARY KEY,
    transaction_id VARCHAR(64) NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    product_id VARCHAR(64) NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    product_name VARCHAR(255) NOT NULL,
    quantity INT NOT NULL,
    unit_price NUMERIC(15, 2) NOT NULL,
    discount_percent NUMERIC(5, 2) DEFAULT 0.00,
    subtotal NUMERIC(15, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tx_items_transaction_id ON transaction_items (transaction_id);
CREATE INDEX IF NOT EXISTS idx_tx_items_product_id ON transaction_items (product_id);

-- 9. PREORDERS (SISTEM PREORDER EKSKLUSIF)
CREATE TABLE IF NOT EXISTS preorders (
    id VARCHAR(64) PRIMARY KEY,
    order_number VARCHAR(64) NOT NULL UNIQUE,
    customer_name VARCHAR(120) NOT NULL,
    customer_phone VARCHAR(32) NOT NULL,
    product_id VARCHAR(64) NOT NULL REFERENCES products(id),
    quantity INT NOT NULL DEFAULT 1,
    total_price NUMERIC(15, 2) NOT NULL,
    down_payment NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    status preorder_status_enum NOT NULL DEFAULT 'Dipesan',
    order_date DATE NOT NULL DEFAULT CURRENT_DATE,
    estimated_arrival DATE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. STOCK ADJUSTMENT (PENYESUAIAN STOK TIDAK VALID)
CREATE TABLE IF NOT EXISTS stock_adjustments (
    id VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(64) NOT NULL REFERENCES products(id),
    quantity_adjusted INT NOT NULL, -- positif atau negatif
    reason adjustment_reason_enum NOT NULL,
    notes TEXT NOT NULL,
    user_id VARCHAR(64) REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 11. STOCK OPNAME SESSIONS
CREATE TABLE IF NOT EXISTS stock_opnames (
    id VARCHAR(64) PRIMARY KEY,
    session_date DATE NOT NULL DEFAULT CURRENT_DATE,
    auditor_id VARCHAR(64) REFERENCES users(id),
    status VARCHAR(32) NOT NULL DEFAULT 'Draft',
    total_variance_count INT NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stock_opname_items (
    id VARCHAR(64) PRIMARY KEY,
    opname_id VARCHAR(64) REFERENCES stock_opnames(id) ON DELETE CASCADE,
    product_id VARCHAR(64) REFERENCES products(id),
    system_stock INT NOT NULL,
    physical_stock INT NOT NULL,
    variance INT NOT NULL,
    notes TEXT
);

-- 12. AUDIT TRAIL LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    entity_name VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64),
    payload JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- SEED DATA & MIGRATION READY NOTATION:
-- Skema di atas dapat dieksekusi langsung di psql: `psql -d nusantara_swalayan -f schema.sql`
-- Drizzle ORM atau Prisma schema dapat di-generate otomatis dari DDL di atas.
