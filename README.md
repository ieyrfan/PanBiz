# PanBiz POS

> Full-stack Point-of-Sale system for restaurants, cafes, and food stalls in Malaysia.

## Features

### Frontend (10 Modules)
- **POS** — Cart, product grid, categories, search, order types (dine-in/takeaway/delivery), hold/resume, void, split payments, receipt
- **Products** — CRUD with categories (parent-child), PLU codes, barcodes, BOM (recipe editor), CSV import/export
- **Inventory** — Raw ingredient tracking, BOM-based portion calculation, stock in/out/adjustment, low-stock warnings
- **Tables** — Floor plan view, table status (free/occupied/waiting/reserved)
- **Reservations** — Book tables with name, phone, date/time, party size
- **Customers** — CRM with loyalty points and spending history
- **Staff** — Staff management with PIN-based login and role-based access
- **Reports** — Daily sales, revenue, gross profit, product rankings, payment breakdown, 7-day trends, CSV export
- **Kitchen Display** — Ticket queue, elapsed time tracking, mark-complete
- **Settings** — Store info, tax rate, currency, language/theme toggle, JSON backup

### Backend (17 API Routes)
- JWT authentication with bcrypt PIN hashing
- Zod schema validation on all inputs
- Role-based access control (owner > manager > cashier > chef)
- PostgreSQL with 25+ tables, indexes, constraints, and triggers
- Rate limiting, CORS, and security headers
- Audit logging on all critical operations

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla HTML/CSS/JS (IIFE modules) |
| Backend | Node.js + Fastify 4 |
| Database | PostgreSQL 15+ |
| Auth | JWT + bcrypt |
| Validation | Zod |
| Fonts | DM Sans + IBM Plex Mono |

## Quick Start

### Option 1: Docker

```bash
git clone https://github.com/ieyrfan/PanBiz.git
cd PanBiz
docker-compose up -d

# Run migration and seed demo data
docker-compose exec api npm run migrate
docker-compose exec api npm run seed
```

- Frontend: http://localhost:8080
- API: http://localhost:3000

### Option 2: Local Development

```bash
# Prerequisites: Node.js 18+, PostgreSQL 15+

# Setup database
createdb panbiz

# Setup server
cd server
cp .env.example .env    # edit with your DB credentials
npm install
npm run migrate
npm run seed

# Start API
npm run dev

# Open frontend
# Open index.html directly in your browser
```

## Login Credentials (Demo)

| Staff Code | PIN | Role |
|-----------|-----|------|
| ADMIN | 0000 | Owner |
| CASH | 1111 | Cashier |
| CHEF | 2222 | Chef |

## Project Structure

```
panbiz/
├── index.html                     # Main SPA entry
├── css/style.css                  # Design system (light/dark, responsive)
├── js/
│   ├── api.js                     # API service layer
│   ├── app.js                     # App controller / router
│   ├── store.js                   # Data layer (localStorage + API sync)
│   ├── i18n.js                    # Translations (BM/EN)
│   ├── util.js                    # Utilities
│   └── views/                     # 9 view modules
├── server/
│   ├── Dockerfile
│   ├── .env.example
│   ├── db/migrate.sql             # PostgreSQL schema (25+ tables)
│   └── src/
│       ├── index.js               # Fastify server
│       ├── config.js              # Configuration
│       ├── db/                    # Pool, migrations, seed
│       ├── middleware/            # Auth, validation, error handler
│       └── routes/                # 17 API route files
├── docker-compose.yml
└── README.md
```

## API Endpoints

<details>
<summary><b>Auth</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/register` | Register new store |
| GET | `/api/auth/me` | Current user info |
| POST | `/api/auth refresh` | Refresh JWT token |

</details>

<details>
<summary><b>Products</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/products` | List products (paginated, searchable) |
| POST | `/api/products` | Create product |
| PUT | `/api/products/:id` | Update product |
| DELETE | `/api/products/:id` | Delete product |
| GET | `/api/products/csv/export` | Export CSV |
| POST | `/api/products/csv/import` | Import CSV |

</details>

<details>
<summary><b>Categories</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/categories` | List categories |
| POST | `/api/categories` | Create category |
| PUT | `/api/categories/:id` | Update category |
| DELETE | `/api/categories/:id` | Delete category |

</details>

<details>
<summary><b>Ingredients</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/ingredients` | List ingredients |
| POST | `/api/ingredients` | Create ingredient |
| PUT | `/api/ingredients/:id` | Update ingredient |
| DELETE | `/api/ingredients/:id` | Delete ingredient |
| POST | `/api/ingredients/stock-movement` | Record stock movement |

</details>

<details>
<summary><b>Bill of Materials (Recipes)</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/bom/:productId` | View recipe |
| PUT | `/api/bom/:productId` | Update recipe |
| GET | `/api/bom/portions/:productId` | Calculate available portions |

</details>

<details>
<summary><b>Orders</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/orders` | List orders |
| POST | `/api/orders` | Create order |
| GET | `/api/orders/:id` | Order detail |
| PATCH | `/api/orders/:id/status` | Update status |
| POST | `/api/orders/:id/hold` | Hold order |
| POST | `/api/orders/:id/resume` | Resume held order |

</details>

<details>
<summary><b>Payments</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/payments` | List payments |
| POST | `/api/payments` | Record payment |
| POST | `/api/payments/complete` | Complete sale (multi-method) |

</details>

<details>
<summary><b>Tables</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tables` | List tables |
| POST | `/api/tables` | Create table |
| PUT | `/api/tables/:id` | Update table |
| PATCH | `/api/tables/:id/status` | Change table status |
| DELETE | `/api/tables/:id` | Delete table |

</details>

<details>
<summary><b>Reservations</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/reservations` | List reservations |
| POST | `/api/reservations` | Create reservation |
| PUT | `/api/reservations/:id` | Update reservation |
| DELETE | `/api/reservations/:id` | Cancel reservation |

</details>

<details>
<summary><b>Customers</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/customers` | List customers |
| POST | `/api/customers` | Create customer |
| PUT | `/api/customers/:id` | Update customer |
| DELETE | `/api/customers/:id` | Delete customer |

</details>

<details>
<summary><b>Staff</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/staff` | List staff |
| POST | `/api/staff` | Create staff |
| PUT | `/api/staff/:id` | Update staff |
| DELETE | `/api/staff/:id` | Delete staff |

</details>

<details>
<summary><b>Inventory</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/inventory/summary` | Stock summary |
| GET | `/api/inventory/movements` | Stock movement history |
| GET | `/api/inventory/bom-overview` | BOM overview |

</details>

<details>
<summary><b>Kitchen</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/kitchen` | List kitchen tickets |
| POST | `/api/kitchen/:id/complete` | Mark order complete |

</details>

<details>
<summary><b>Reports</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/reports/today` | Today's summary |
| GET | `/api/reports/daily` | Daily report |
| GET | `/api/reports/sales-trend` | 30-day sales trend |
| GET | `/api/reports/products-ranking` | Product ranking |
| GET | `/api/reports/gross-profit` | Gross profit |

</details>

<details>
<summary><b>Settings</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/settings` | Get settings |
| PATCH | `/api/settings` | Update settings |
| POST | `/api/settings/backup` | Export backup |
| POST | `/api/settings/reset` | Reset data |

</details>

<details>
<summary><b>System</b></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |

</details>

## Security

- PINs stored with bcrypt (never plaintext)
- JWT tokens for session management
- Role-based access control per endpoint
- Zod validation on all inputs
- Rate limiting (100 req/min)
- Security headers (X-Content-Type-Options, X-Frame-Options, HSTS)
- Parameterized SQL queries (no injection)

## License

MIT
