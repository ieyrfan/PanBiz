-- ============================================================
-- PanBiz POS — Production Schema (PostgreSQL 15+)
-- Idempotent: safe to run multiple times.
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ---------- ENUMS ----------
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('owner','manager','cashier','chef'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE order_status AS ENUM ('open','held','paid','voided','refunded'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE order_type AS ENUM ('dine_in','takeaway','delivery'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_method AS ENUM ('cash','card','ewallet','voucher','bank_transfer'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE stock_direction AS ENUM ('in','out','adjustment'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE table_status AS ENUM ('free','occupied','waiting','reserved'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- STORES
-- ============================================================
CREATE TABLE IF NOT EXISTS stores (
  id            BIGSERIAL PRIMARY KEY,
  uuid          UUID NOT NULL DEFAULT uuid_generate_v4() UNIQUE,
  name          VARCHAR(120) NOT NULL,
  address       TEXT,
  phone         VARCHAR(30),
  tax_name      VARCHAR(20) NOT NULL DEFAULT 'SST',
  tax_rate      DECIMAL(5,2) NOT NULL DEFAULT 6.00 CHECK (tax_rate >= 0 AND tax_rate <= 100),
  currency_sym  VARCHAR(5) NOT NULL DEFAULT 'RM',
  receipt_footer TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by    BIGINT,
  deleted_at    TIMESTAMPTZ
);

-- ============================================================
-- ROLES & USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS roles (
  id           BIGSERIAL PRIMARY KEY,
  name         VARCHAR(30) NOT NULL UNIQUE,
  description  TEXT,
  permissions  JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by   BIGINT,
  deleted_at   TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS users (
  id           BIGSERIAL PRIMARY KEY,
  uuid         UUID NOT NULL DEFAULT uuid_generate_v4() UNIQUE,
  store_id     BIGINT NOT NULL REFERENCES stores(id),
  role_id      BIGINT NOT NULL REFERENCES roles(id),
  staff_code   VARCHAR(20) NOT NULL,
  full_name    VARCHAR(120) NOT NULL,
  pin_hash     TEXT NOT NULL,
  phone        VARCHAR(30),
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by   BIGINT,
  deleted_at   TIMESTAMPTZ,
  UNIQUE (store_id, staff_code)
);

CREATE TABLE IF NOT EXISTS sessions (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id),
  token_hash   TEXT NOT NULL,
  ip_address   INET,
  user_agent   TEXT,
  expires_at   TIMESTAMPTZ NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at   TIMESTAMPTZ
);

-- ============================================================
-- CATEGORIES & PRODUCTS
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id           BIGSERIAL PRIMARY KEY,
  store_id     BIGINT NOT NULL REFERENCES stores(id),
  parent_id    BIGINT REFERENCES categories(id),
  name         VARCHAR(80) NOT NULL,
  sort_order   INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by   BIGINT,
  deleted_at   TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS products (
  id            BIGSERIAL PRIMARY KEY,
  uuid          UUID NOT NULL DEFAULT uuid_generate_v4() UNIQUE,
  store_id      BIGINT NOT NULL REFERENCES stores(id),
  category_id   BIGINT REFERENCES categories(id),
  plu           VARCHAR(20),
  name          VARCHAR(150) NOT NULL,
  description   TEXT,
  barcode       VARCHAR(50),
  price         DECIMAL(10,2) NOT NULL CHECK (price >= 0),
  cost          DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order    INT NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by    BIGINT,
  deleted_at    TIMESTAMPTZ,
  UNIQUE (store_id, plu)
);

CREATE TABLE IF NOT EXISTS product_variants (
  id            BIGSERIAL PRIMARY KEY,
  product_id    BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name          VARCHAR(80) NOT NULL,
  price_delta   DECIMAL(10,2) NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by    BIGINT,
  deleted_at    TIMESTAMPTZ
);

-- ============================================================
-- SUPPLIERS & PURCHASE ORDERS
-- ============================================================
CREATE TABLE IF NOT EXISTS suppliers (
  id            BIGSERIAL PRIMARY KEY,
  store_id      BIGINT NOT NULL REFERENCES stores(id),
  name          VARCHAR(120) NOT NULL,
  phone         VARCHAR(30),
  email         VARCHAR(120),
  whatsapp      VARCHAR(30),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by    BIGINT,
  deleted_at    TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id            BIGSERIAL PRIMARY KEY,
  store_id      BIGINT NOT NULL REFERENCES stores(id),
  supplier_id   BIGINT REFERENCES suppliers(id),
  reference_no  VARCHAR(40),
  status        VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','received','cancelled')),
  total_amount  DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by    BIGINT,
  deleted_at    TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id              BIGSERIAL PRIMARY KEY,
  po_id           BIGINT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  ingredient_id   BIGINT NOT NULL REFERENCES ingredients(id),
  quantity        DECIMAL(10,3) NOT NULL CHECK (quantity > 0),
  unit_cost       DECIMAL(10,2) NOT NULL CHECK (unit_cost >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT
);

-- ============================================================
-- INGREDIENTS & STOCK (bahan mentah + BOM)
-- ============================================================
CREATE TABLE IF NOT EXISTS ingredients (
  id              BIGSERIAL PRIMARY KEY,
  store_id        BIGINT NOT NULL REFERENCES stores(id),
  name            VARCHAR(100) NOT NULL,
  unit            VARCHAR(10) NOT NULL,
  current_stock   DECIMAL(12,3) NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  min_stock       DECIMAL(12,3) NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  cost_per_unit   DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (cost_per_unit >= 0),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT,
  deleted_at      TIMESTAMPTZ,
  UNIQUE (store_id, name)
);

CREATE TABLE IF NOT EXISTS product_boms (
  id            BIGSERIAL PRIMARY KEY,
  product_id    BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  ingredient_id BIGINT NOT NULL REFERENCES ingredients(id),
  quantity      DECIMAL(10,3) NOT NULL CHECK (quantity > 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by    BIGINT,
  UNIQUE (product_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id              BIGSERIAL PRIMARY KEY,
  store_id        BIGINT NOT NULL REFERENCES stores(id),
  ingredient_id   BIGINT NOT NULL REFERENCES ingredients(id),
  direction       stock_direction NOT NULL,
  quantity        DECIMAL(12,3) NOT NULL CHECK (quantity <> 0),
  reason          VARCHAR(40),
  unit_cost       DECIMAL(10,2),
  supplier_id     BIGINT REFERENCES suppliers(id),
  reference_no    VARCHAR(40),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT
);

-- ============================================================
-- TABLES & CUSTOMERS
-- ============================================================
CREATE TABLE IF NOT EXISTS tables (
  id            BIGSERIAL PRIMARY KEY,
  store_id      BIGINT NOT NULL REFERENCES stores(id),
  name          VARCHAR(20) NOT NULL,
  capacity      INT NOT NULL DEFAULT 2 CHECK (capacity > 0),
  status        table_status NOT NULL DEFAULT 'free',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by    BIGINT,
  deleted_at    TIMESTAMPTZ,
  UNIQUE (store_id, name)
);

CREATE TABLE IF NOT EXISTS customers (
  id              BIGSERIAL PRIMARY KEY,
  store_id        BIGINT NOT NULL REFERENCES stores(id),
  name            VARCHAR(120) NOT NULL,
  phone_number    VARCHAR(30) UNIQUE,
  email           VARCHAR(120),
  total_spend     DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (total_spend >= 0),
  loyalty_points  INT NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT,
  deleted_at      TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS reservations (
  id              BIGSERIAL PRIMARY KEY,
  store_id        BIGINT NOT NULL REFERENCES stores(id),
  table_id        BIGINT REFERENCES tables(id),
  customer_id     BIGINT REFERENCES customers(id),
  reservation_date TIMESTAMPTZ NOT NULL,
  party_size      INT NOT NULL DEFAULT 1,
  status          VARCHAR(20) NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','arrived','cancelled')),
  deposit_amount  DECIMAL(10,2) NOT NULL DEFAULT 0,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT
);

-- ============================================================
-- ORDERS & ITEMS
-- ============================================================
CREATE TABLE IF NOT EXISTS orders (
  id              BIGSERIAL PRIMARY KEY,
  uuid            UUID NOT NULL DEFAULT uuid_generate_v4() UNIQUE,
  store_id        BIGINT NOT NULL REFERENCES stores(id),
  order_no        VARCHAR(30) NOT NULL,
  customer_id     BIGINT REFERENCES customers(id),
  table_id        BIGINT REFERENCES tables(id),
  user_id         BIGINT NOT NULL REFERENCES users(id),
  order_type      order_type NOT NULL DEFAULT 'dine_in',
  status          order_status NOT NULL DEFAULT 'open',
  subtotal        DECIMAL(12,2) NOT NULL DEFAULT 0,
  discount_total  DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  tax_total       DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  grand_total     DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
  cust_name       VARCHAR(120),
  address         TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT,
  deleted_at      TIMESTAMPTZ,
  UNIQUE (store_id, order_no)
);

CREATE TABLE IF NOT EXISTS order_items (
  id              BIGSERIAL PRIMARY KEY,
  order_id        BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id      BIGINT NOT NULL REFERENCES products(id),
  variant_id      BIGINT REFERENCES product_variants(id),
  name_snapshot   VARCHAR(150) NOT NULL,
  unit_price      DECIMAL(10,2) NOT NULL CHECK (unit_price >= 0),
  quantity        DECIMAL(10,3) NOT NULL CHECK (quantity > 0),
  line_total      DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT
);

CREATE TABLE IF NOT EXISTS order_item_modifiers (
  id              BIGSERIAL PRIMARY KEY,
  order_item_id   BIGINT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  modifier_type   VARCHAR(30) NOT NULL,
  value           VARCHAR(120) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- DISCOUNTS & PAYMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS discounts (
  id            BIGSERIAL PRIMARY KEY,
  store_id      BIGINT NOT NULL REFERENCES stores(id),
  name          VARCHAR(80) NOT NULL,
  type          VARCHAR(20) NOT NULL CHECK (type IN ('percentage','fixed','loyalty')),
  value         DECIMAL(10,2) NOT NULL CHECK (value >= 0),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by    BIGINT,
  deleted_at    TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS order_discounts (
  id              BIGSERIAL PRIMARY KEY,
  order_id        BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  discount_id     BIGINT REFERENCES discounts(id),
  amount          DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT
);

CREATE TABLE IF NOT EXISTS payments (
  id              BIGSERIAL PRIMARY KEY,
  uuid            UUID NOT NULL DEFAULT uuid_generate_v4() UNIQUE,
  order_id        BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method          payment_method NOT NULL,
  amount          DECIMAL(12,2) NOT NULL CHECK (amount > 0),
  change_amount   DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (change_amount >= 0),
  reference_no    VARCHAR(60),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT
);

-- ============================================================
-- VOIDS & AUDIT
-- ============================================================
CREATE TABLE IF NOT EXISTS voids (
  id              BIGSERIAL PRIMARY KEY,
  order_id        BIGINT REFERENCES orders(id),
  order_item_id   BIGINT REFERENCES order_items(id),
  reason          VARCHAR(60) NOT NULL,
  amount          DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT NOT NULL REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id              BIGSERIAL PRIMARY KEY,
  store_id        BIGINT REFERENCES stores(id),
  user_id         BIGINT REFERENCES users(id),
  action          VARCHAR(60) NOT NULL,
  entity_type     VARCHAR(40),
  entity_id       BIGINT,
  detail          JSONB,
  ip_address      INET,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SETTINGS & TAX
-- ============================================================
CREATE TABLE IF NOT EXISTS settings (
  id              BIGSERIAL PRIMARY KEY,
  store_id        BIGINT NOT NULL REFERENCES stores(id) UNIQUE,
  lang            VARCHAR(5) NOT NULL DEFAULT 'ms',
  theme           VARCHAR(10) NOT NULL DEFAULT 'light',
  round_to        DECIMAL(4,2) NOT NULL DEFAULT 0.05,
  loyalty_rate    DECIMAL(6,3) NOT NULL DEFAULT 1.000 CHECK (loyalty_rate >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tax_rates (
  id              BIGSERIAL PRIMARY KEY,
  store_id        BIGINT NOT NULL REFERENCES stores(id),
  name            VARCHAR(30) NOT NULL,
  rate            DECIMAL(5,2) NOT NULL CHECK (rate >= 0),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from  DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      BIGINT,
  deleted_at      TIMESTAMPTZ
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_users_store        ON users(store_id);
CREATE INDEX IF NOT EXISTS idx_categories_store    ON categories(store_id);
CREATE INDEX IF NOT EXISTS idx_categories_parent   ON categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_products_store_cat  ON products(store_id, category_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_products_active     ON products(is_active) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_ingredients_store   ON ingredients(store_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_boms_product        ON product_boms(product_id);
CREATE INDEX IF NOT EXISTS idx_boms_ingredient     ON product_boms(ingredient_id);
CREATE INDEX IF NOT EXISTS idx_stockmove_store     ON stock_movements(store_id, ingredient_id, created_at);
CREATE INDEX IF NOT EXISTS idx_tables_store        ON tables(store_id, status);
CREATE INDEX IF NOT EXISTS idx_customers_store     ON customers(store_id);
CREATE INDEX IF NOT EXISTS idx_customers_phone     ON customers(phone_number);
CREATE INDEX IF NOT EXISTS idx_orders_store_created ON orders(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status       ON orders(status) WHERE status <> 'voided';
CREATE INDEX IF NOT EXISTS idx_orders_customer     ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_table        ON orders(table_id);
CREATE INDEX IF NOT EXISTS idx_orders_user         ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order   ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_payments_order      ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_method     ON payments(method, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_discounts_store     ON discounts(store_id) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_voids_order         ON voids(order_id);
CREATE INDEX IF NOT EXISTS idx_audit_user_action   ON audit_logs(user_id, action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_store         ON audit_logs(store_id, created_at DESC);

-- ============================================================
-- updated_at trigger
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT table_name FROM information_schema.columns
    WHERE column_name = 'updated_at' AND table_schema = 'public'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_updated_at ON %I;', t);
    EXECUTE format('CREATE TRIGGER trg_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at();', t);
  END LOOP;
END $$;
