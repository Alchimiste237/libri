# Libri

A bilingual (English / French) digital publishing and reading platform built from `prd.txt` v0.1.

Readers subscribe to read the whole catalogue, authors publish PDF/EPUB books for free and earn a share of a monthly author revenue pool driven by qualified reading time, and administrators moderate publications and run the monthly payout cycle.

| Layer | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query |
| API | Laravel 13, Sanctum personal access tokens, PHP 8.4 |
| Database | MySQL 8 / MariaDB 10.4+ (SQLite in-memory for the automated test suite) |
| Files | Original PDF/EPUB files are stored privately; leads only receive extracted chapter text |

---

## What is implemented

**Reader**
- Catalogue with search (title, author, keyword, ISBN), category/language filters, sorting and pagination.
- Home page with featured, new releases, most-read, categories and plans.
- Book detail pages, free preview of the first N chapters, ratings and reviews, related books.
- Online reader: table of contents, chapter navigation, adjustable font size, light/sepia/night themes, bookmarks, in-book search, saved reading progress, personalized watermark.
- Personal library, reading progress, subscription management, payment history, profile and password management.
- Full reading requires an active monthly/yearly subscription; previews stay free.

**Author**
- Author profile (pen name, bio, payout details).
- Upload PDF/EPUB (text extraction into chapters) and cover images, save drafts, edit rejected books.
- Submit for moderation; see status and rejection reasons.
- Dashboard with readers, views, reading time, top books, recent books.
- Monthly earnings statements, available balance, payout history, per-book reading statistics.

**Administration**
- Platform overview: accounts, active subscriptions, monthly net revenue, reading minutes, complaints, payout queue.
- Moderation queue with approve/reject (reason required) and take-down flow.
- Book management (feature, take down), user roles and suspension.
- Bilingual category management, payments and subscription records.
- Revenue pool calculation, monthly payout batches, payout status updates.
- Copyright complaints workflow and review moderation.
- Platform settings (author pool share, processing fee, payout threshold, preview chapters, support email, copyright policy).

**Money & business rules**
- 60% of eligible net subscription revenue goes to the author pool (rule 9); 40% stays with the platform.
- Eligible revenue = successful subscription payments (minus processing fee) in the period, converted to XAF.
- Qualified reading is measured server-side from reader heartbeats, capped per heartbeat and per reader per day; self-reading never earns. Suspicious/over-cap activity is flagged and excluded (rule 12).
- Earnings are split pro-rata by qualified reading time; every statement is stored.
- Payout batches are monthly, above a configurable threshold; unpaid balances roll over (rules 10–11).
- Uploaded books are never exposed as public downloads; the reader only receives normalized chapter text with a per-reader watermark.

**Payments**
- Provider-agnostic `PaymentGateway` contract (`app/Services/Payments`) with a working **sandbox** driver, signed webhook endpoint, payment records and idempotent activation.
- The provider is intentionally left open, as the PRD lists it as an outstanding decision. To add MTN/Orange Mobile Money, Flutterwave, Campay/Notch Pay, etc., implement `PaymentGateway`, register the driver in `PaymentManager`, add the env credentials and expose the provider webhook secret.
- The demo sandbox lets you complete a checkout with no real money.

**Bilingual UI**
- Every screen is available in English and French (header switch). Category, plan and month/currency formatting follow the selected locale. Book language is independent from interface language.

---

## Repository layout

```
backend/                 Laravel API
  app/Http/Controllers   Public, reader, author and admin endpoints
  app/Models             Eloquent models
  app/Services           Book extraction, access rules, reading, billing, earnings, payments
  database/migrations    MySQL schema
  database/seeders       Demo catalogue, readers, authors and revenue history
  routes/api.php         API routes
frontend/                React SPA
  src/pages              Public, account, author and admin screens
  src/components         Design system, book cards/covers, layouts, guards
  src/i18n.tsx           EN/FR dictionary and provider
  src/lib                API client, auth context, hooks, formatting, types
prd.txt                  Product requirements
```

---

## Quick start

### Requirements
- PHP 8.3+ with `pdo_mysql`, `zip`, `dom`, `gd`, `mbstring`
- Composer 2
- Node 20+
- MySQL 8+ or MariaDB 10.4+

### 1. API

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Create the database, then set the credentials in `backend/.env`:

```sql
CREATE DATABASE libri CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```dotenv
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=libri
DB_USERNAME=root
DB_PASSWORD=your-password

FRONTEND_URL=http://localhost:5173
PAYMENT_GATEWAY=sandbox
```

```bash
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

The seeder creates the demo catalogue, subscriptions, reading history, a calculated previous-month revenue pool, one paid payout and one pending payout.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env       # VITE_API_URL=http://localhost:8000/api
npm run dev                # http://localhost:5173
```

### Demo accounts

All demo passwords are `password`.

| Role | Email | What to try |
|---|---|---|
| Reader (subscribed) | `reader@libri.test` | Read a full book, library, bookmarks |
| Reader (yearly plan) | `paul@libri.test` | French interface and yearly billing |
| Reader (no subscription) | `sandra@libri.test` | Previews and the subscribe flow |
| Author | `ada@libri.test` | Dashboard, earnings, upload a book |
| Author | `moussa@libri.test` | Pending/draft books, missing payout details |
| Author | `claire@libri.test` | French author, pending payout |
| Admin | `admin@libri.test` | Moderation, payouts, settings |

---

## Business logic reference

Relevant settings (config files + admin Settings screen):

| Setting | Default | Where |
|---|---|---|
| Author pool share | `0.60` | `config/platform.php`, admin settings |
| Processing fee | `2.5%` | used when a payment settles |
| Payout threshold | `10,000 XAF` (demo seed: 5,000) | admin settings |
| Indicative FX | USD 610 XAF, EUR 660 XAF | `config/platform.php` |
| Preview chapters | 1 | admin settings / per book |
| Reading caps | 120 s per heartbeat, 30 s minimum, 14,400 s per reader per day | `config/platform.php` |

Monthly cycle commands (also scheduled in `routes/console.php`):

```bash
php artisan earnings:calculate 2026-11   # build revenue pool + author statements
php artisan payouts:run 2026-11          # create payout batches above threshold
php artisan subscriptions:expire         # expire periods that ended
```

API highlights:

```
GET  /api/home                    catalogue home payload
GET  /api/books?q=&category=&language=&sort=
GET  /api/books/{slug}/preview    free preview
GET  /api/books/{slug}/read       full content (active subscription / owner)
POST /api/reading/heartbeat       qualified reading tracking
POST /api/subscriptions/checkout  create payment + subscription
POST /api/payments/{ref}/confirm  sandbox confirmation
GET  /api/author/dashboard
GET  /api/admin/dashboard
POST /api/admin/earnings/calculate
```

---

## Tests

```bash
cd backend
php artisan test
```

30 feature tests cover: authentication/roles, subscription checkout and activation, cancellation grace and expiry, renewal extension, preview access rules, reading caps, bookmarks/progress, earnings split, payout rollover and failure handling, EPUB ingestion and moderation, and rejection/resubmission.

The suite runs against in-memory SQLite so it needs no MySQL server.

### Verification notes
- Backend API and the React build were verified locally against a portable MariaDB 11.4 instance (this machine has no system MySQL); `.devdb/` is gitignored and local `backend/.env` points at port `3307`.
- Frontend production build: `npm run build` passes (`tsc -b && vite build`).
- API flows exercised with curl: login, catalogue, subscriber reading content, checkout → confirm → reading access, author dashboard/earnings, admin dashboard, CORS preflight.

---

## Deliberate MVP gaps

The following PRD items were left open or out of the first release, matching the PRD's outstanding decisions:

- Final product name/branding (using **Libri**), subscription prices, minimum payout and exact “eligible revenue” definition (configurable, currently 2.5% processing fee subtracted before the 60% split).
- Payment provider selection and live Mobile Money/card integration (sandbox driver is production-shaped but simulated; signed webhooks supported).
- Email address verification (registration/login works, no SMTP is configured; mailer logs by default), password-reset emails, refunds/chargebacks, automatic recurring charges (readers renew from the subscription screen), advanced fraud detection (caps and daily limits are enforced, no device fingerprinting), recommendations/social reading, author premium plans, downloadable/offline reading, and full-text search index.
- Reading units are chapters extracted from uploads; PDFs without a text layer are rejected because scanned pages cannot be watermarked or displayed as text.
