# PanBiz POS — Spesifikasi Rujukan Utama

> Dokumen ini disimpan sebagai rujukan keseluruhan PanBiz. Ia MERANGKUMI rekabentuk
> yang dihasratkan (target architecture), bukan semestinya apa yang sudah dibina.
> Rujuk `docs/SCHEMA_DECISIONS.md` untuk perkara yang sudah diselaraskan dengan kod sebenar.

Nama: PanBiz | Tagline: Pandai Berniaga
Target: Restoran, kafe, kedai makan, warung, food court, caterer
Platform: Tablet Android 10" (utama), Desktop Web (pengurusan), Mobile Web (owner)
Pendekatan: Offline-first dengan cloud sync

## Seni Bina (ringkas)
- Frontend POS: React/Flutter di tablet. Web dashboard: Next.js.
- Backend API: Node.js + Fastify, PostgreSQL 16+, Redis, MinIO/S3.
- Microservices terpencil: Order, Inventory, Report. Event-driven + idempotent.
- Integrasi: TNG, GrabPay, Boost, FPX, GrabFood, FoodPanda, Xero, LHDN e-invoice.

## Database (target 42 table)
stores, roles, users, sessions, categories, products, product_variants,
product_modifier_groups, product_modifier_options, product_recipes (BOM),
product_allergens, suppliers, customers, customer_wallets, customer_credit,
tables, reservations, orders, order_items, order_item_modifiers, order_courses,
payments, voids, refunds, discount_rules, discount_usage, tax_rates,
product_stock, stock_adjustments, stock_transfers, purchase_orders,
purchase_order_items, waste_records, shift_records, cash_reconciliation,
petty_cash, price_history, audit_logs, settings, sync_queue, notifications,
media_files.

## Prinsip Rekabentuk UI (Anti-AI-Slop)
- Function over form, glanceable, gloved-hand friendly (48x48 min), high contrast.
- DILARANG: gradient ungu-cyan, glassmorphism, ikon 3D isometric, animasi bouncy,
  background grid/dot, particle/glow, rounded 16-24px seragam, font Inter/Space Grotesk.
- Warna: Primary #1B5E20, Secondary #FF6F00, Success #2E7D32, Danger #C62828,
  Warning #F9A825, Surface #F5F5F5, Text #212121.
- Font UI: Lexend. Font nombor: JetBrains Mono (tabular).
  (Nota: app sekarang guna DM Sans + IBM Plex Mono — lihat SCHEMA_DECISIONS.md)

## Roadmap
- Fasa 1 MVP (3-4 bln): Produk, Pesanan asas, Bayar tunai, Meja, Staf, Laporan asas, Offline.
- Fasa 2 (2-3 bln): Split pay, KDS, CRM, Stok, Diskaun, Multi-terminal.
- Fasa 3 (3-4 bln): Multi-cawangan, BOM, PO, CRM lanjut, Delivery, Accounting, E-invoice, Kiosk, QR.
- Fasa 4: AI forecasting, analytics, loyalty, white-label.

## Modul (15)
1 Produk & Menu  2 Order  3 Payment  4 Meja & Tempahan  5 KDS  6 Stok & Inventori
7 Purchase Order  8 CRM  9 Promosi  10 Staf & Syif  11 Laporan  12 Cukai & Compliance
13 Keselamatan  14 Offline & Sync  15 Integrasi Luar

## Non-Functional
- API read <100ms p95, write <200ms p95. Uptime 99.9%. Offline 100%.
- Skala: 10k store, 50k produk/store, 10k transaksi/store/hari, 50k concurrent.
- TLS 1.3, AES-256 at rest, RBAC, JWT, PCI DSS, audit_logs tak boleh delete.

## API (ringkas, 150+ endpoint)
/auth, /stores, /users, /products, /categories, /orders, /payments, /tables,
/reservations, /customers, /stock, /purchase-orders, /discounts, /reports,
/settings, /sync, /audit-logs. Lihat `docs/API_ENDPOINTS.md` untuk senarai penuh.
