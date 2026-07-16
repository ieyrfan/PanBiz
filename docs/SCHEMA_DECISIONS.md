# Keputusan Schema & Penyelarasan (Spec vs Kod Sebenar)

Dokumen ini merekod keputusan bila spesifikasi rujukan (`SPEC_PANBIZ.md`)
BERCANGGAH dengan apa yang sudah dibina dalam `panbiz/`.

## 1. ID Type: BIGSERIAL vs UUID
- **Spec rujukan**: UUID (`gen_random_uuid()`).
- **Kod sebenar (store.js)**: BIGSERIAL + `id` string seperti `P001`, `I001`, `T1`.
- **Keputusan**: Untuk prototype/frontend sekarang kekal BIGSERIAL + kod pendek.
  Bila masuk production PostgreSQL, tukar ke UUID seperti spec. Tiada breaking
  selagi API abstraction ada.

## 2. Stok: product_stock ledger vs ingredients + BOM
- **Spec rujukan**: `product_stock` sebagai ledger pergerakan stok untuk produk SIAP.
- **Kod sebenar**: `ingredients` (bahan mentah) + `product_boms` (resepi).
  Jualan auto-tolak bahan ikut BOM. Ini LEBIH BETUL untuk kedai makan.
- **Keputusan**: Ikut kod sebenar (bahan mentah + BOM). `product_stock` dalam
  spec rujukan ditafsir sebagai `stock_movements` (ledger bahan). Produk siap
  TAK simpan stok sendiri — dikira dari BOM.

## 3. order_type & status enums
- **Kod sebenar**: orderType `dine/takeaway/delivery`; status order belum guna enum penuh.
- **Spec**: `dine_in/takeaway/delivery`; status `open/hold/in_progress/ready/closed/voided`.
- **Keputusan**: Migrasi ke nilai spec bila dah ada backend. Frontend sekarang
  dah betul (meja hanya untuk dine_in; takeaway= nama; delivery= alamat).

## 4. Database engine sebenar
- **Keputusan**: Production = PostgreSQL 16+ (ikut spec).
  Prototype sekarang = localStorage (akan diganti dengan backend + pg).
  Lihat `docs/SCHEMA_POSTGRES.sql` untuk schema production yang sebenar
  (bukan JSON localStorage).

## 5. Font
- **Spec**: Lexend + JetBrains Mono.
- **Kod sebenar**: DM Sans + IBM Plex Mono.
- **Keputusan**: Kedua-dua OK (bukan Inter/Space Grotesk). Kekal DM Sans buat masa ini;
  boleh tukar ke Lexend bila nak.

## 6. Warna
- **Spec**: Primary #1B5E20 (hijau tua), Secondary #FF6F00.
- **Kod sebenar (style.css)**: --green #1f8a4c, --yellow #e8b500.
- **Keputusan**: Selaras arah (hijau + kuning lebuhraya). Fine-tuning warna ke
  nilai spec bila nak polish.

## 7. Table yang BELUM dibina (dari spec 42 table)
Sudah ada (dalam bentuk ringkas): stores, roles, users, sessions, categories,
products, product_variants (field ada), product_boms (product_recipes),
ingredients, suppliers, customers, tables, reservations, orders, order_items,
order_item_modifiers, payments, voids, discount_rules (discounts), tax_rates,
audit_logs, settings, purchase_orders, purchase_order_items, stock_movements.

BELUM: product_modifier_groups, product_modifier_options, product_allergens,
customer_wallets, customer_credit, order_courses, refunds, discount_usage,
stock_adjustments, stock_transfers, waste_records, shift_records,
cash_reconciliation, petty_cash, price_history, sync_queue, notifications,
media_files.

## 8. Modul yang BELUM dibina (dari 15 modul)
Sudah berfungsi asas: Produk, Order, Payment, Meja, Stok, CRM, Laporan, Staf,
Tetapan, KDS (ringkas), Offline-ready (localStorage).
Belum: Purchase Order UI penuh, Promosi engine, Cukai/LHDN e-invoice,
Keselamatan (2FA/biometric), Sync engine sebenar, Integrasi luar.
