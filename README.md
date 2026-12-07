# Libri

A bilingual (English / French) digital publishing and reading platform built from `prd.txt` v0.1.

Readers subscribe to read the whole catalogue, authors publish PDF/EPUB books for free and earn a share of a monthly author revenue pool driven by qualified reading time, and administrators moderate publications and run the monthly payout cycle.

| Layer | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query |
| API | Laravel 13, Sanctum httpOnly cookie sessions (CSRF via XSRF-TOKEN), PHP 8.4 |
| Database | MySQL 8 / MariaDB 10.4+ (SQLite in-memory for the automated test suite) |
| Files | Original PDF/EPUB files are stored privately; leads only receive extracted chapter text |
| Search | MySQL/MariaDB FULLTEXT on title/description/isbn (SQLite LIKE fallback in tests) |
| Deploy | Docker Compose: Caddy (TLS + SPA) → PHP-FPM → MySQL, queue worker + scheduler |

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
  app/Jobs               Queued EPUB/PDF chapter extraction
  database/migrations    MySQL schema
  database/seeders       Demo catalogue, readers, authors and revenue history
  routes/api.php         API routes
frontend/                React SPA
  src/pages              Public, account, author and admin screens
  src/components         Design system, book cards/covers, layouts, guards
  src/i18n.tsx           EN/FR dictionary and provider
  src/lib                API client, auth context, hooks, formatting, types
deploy/                  Docker/Caddy/PHP production assets
scripts/                 Restic backup / restore
.github/                 CI workflow + Dependabot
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

53 feature tests cover: authentication/roles (strict email verification, password reset, admin TOTP 2FA), subscription checkout and activation, cancellation grace and expiry, renewal extension, preview access rules, reading caps, bookmarks/progress, earnings split, payout rollover and failure handling, EPUB ingestion and moderation, FULLTEXT search, queued chapter extraction, and rejection/resubmission.

The suite runs against in-memory SQLite so it needs no MySQL server.

### Verification notes
- Backend API and the React build were verified locally against a portable MariaDB 11.4 instance (this machine has no system MySQL); `.devdb/` is gitignored and local `backend/.env` points at port `3306`.
- Frontend production build: `npm run build` passes (`tsc -b && vite build`).
- API flows exercised with curl: login, catalogue, subscriber reading content, checkout → confirm → reading access, author dashboard/earnings, admin dashboard, CORS preflight.

---

## Production deployment (Railway — primary)

No VPS required. One Railway service runs Caddy + PHP-FPM + queue + scheduler in a single container (`deploy/docker/Dockerfile.railway` + supervisord) because Railway volumes cannot be shared across services — the queue worker must see the same `storage/` volume as the web process. TLS is terminated at Railway's edge; custom domain **libri.lxi.be**.

Repo: https://github.com/Alchimiste237/libri.git

### 1. Create the service

1. [railway.app](https://railway.app) → New Project → **Deploy from GitHub repo** → `Alchimiste237/libri`.
2. Service settings → Build: **Builder = Dockerfile**, Dockerfile path = `deploy/docker/Dockerfile.railway` (repo root as context).
3. Add plugin → **MySQL** (MySQL 8). Wait until ready.

### 2. Wire the database

On the app service → Variables, add references (pick from the MySQL plugin, don't hand-copy passwords):

| Variable | Value |
|---|---|
| `DB_HOST` | `${{MySQL.MYSQLHOST}}` |
| `DB_PORT` | `${{MySQL.MYSQLPORT}}` |
| `DB_DATABASE` | `${{MySQL.MYSQLDATABASE}}` |
| `DB_USERNAME` | `${{MySQL.MYSQLUSER}}` |
| `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |

### 3. App variables

Set these (secrets stay in Railway, never in git):

| Variable | Value |
|---|---|
| `APP_ENV` | `production` |
| `APP_DEBUG` | `false` |
| `APP_KEY` | `php artisan key:generate --show` (locally) |
| `APP_URL` | `https://libri.lxi.be` |
| `FRONTEND_URL` | `https://libri.lxi.be` |
| `SANCTUM_STATEFUL_DOMAINS` | `libri.lxi.be` |
| `SESSION_SECURE_COOKIE` | `true` |
| `TRUSTED_PROXIES` | `*` (only Railway's proxy reaches the container) |
| `RUN_MIGRATIONS` | `false` (migrations run as pre-deploy, below) |
| `QUEUE_CONNECTION` / `SESSION_DRIVER` / `CACHE_STORE` | `database` |
| `LOG_STACK` | `stderr,daily` |
| `MAIL_*` | leave `MAIL_MAILER=log` until SMTP exists |
| `SANDBOX_WEBHOOK_SECRET` | random hex (32+ bytes) |
| `PLATFORM_*` | see `backend/.env.production.example` |

### 4. Volume, health, migrations

- **Volume:** + Volume → mount at `/var/www/html/storage` (uploads + logs survive redeploys).
- **Healthcheck path:** `/up`, timeout `300`.
- **Pre-deploy command:** `php artisan migrate --force` (fails the deploy on migration errors; runs before traffic switches).
- **Start command:** leave the Dockerfile default (`supervisord`).

### 5. Domain

1. Networking → generate a temporary `*.up.railway.app` domain (sanity-check `/up` there first).
2. **Custom Domain** → `libri.lxi.be` → Railway shows a CNAME target.
3. At your DNS provider for `lxi.be`: `CNAME libri.lxi.be → <target>.up.railway.app`. Cert is provisioned automatically.

### 6. Admin account

```bash
railway run php artisan libri:create-admin
```

Admins must complete TOTP 2FA on first login.

### 7. Verify

- `https://libri.lxi.be/up` → 200
- Register → confirmation link appears in Railway logs (mailer is `log` until SMTP is set)
- Catalogue search (FULLTEXT against Railway MySQL)
- Author EPUB upload → queue worker extracts chapters (proves shared volume works)

**Costs (rough):** Hobby $5/mo credit + usage ≈ app + MySQL ≈ $15–25/mo at low traffic.

**Limits:** one volume ⇒ brief downtime on every redeploy (Railway restriction); no horizontal scale until files move to S3/R2.

---

## Alternative: production on a VPS (Docker Compose)

Single VPS, one Compose project, domain **libri.lxi.be**. Caddy serves the built SPA, obtains TLS automatically (Let's Encrypt), and reverse-proxies `/api` to PHP-FPM on the same origin (no CORS in production).

### 1. Configure secrets

```bash
cp .env.production.example .env
cp backend/.env.production.example backend/.env.production
# Edit both: MYSQL_*, APP_KEY (php artisan key:generate --show), FRONTEND_URL,
# SANCTUM_STATEFUL_DOMAINS, APP_URL, payment webhook secret, GlitchTip DSN.
```

Both files are gitignored — copy them onto the VPS with the real secrets (never commit them). For this domain the values are:

- `CADDY_SITE_ADDR=libri.lxi.be`, `CADDY_HTTP_BIND=80:80`, `CADDY_HTTPS_BIND=443:443`
- `APP_URL` / `FRONTEND_URL` = `https://libri.lxi.be` (exact browser origin, no trailing slash)
- `SANCTUM_STATEFUL_DOMAINS=libri.lxi.be` (host only, no scheme)

**Email:** `MAIL_MAILER` is still `log` — verification and password-reset emails go to `storage/logs` and login blocks unverified accounts. Fill `MAIL_HOST`/`MAIL_USERNAME`/`MAIL_PASSWORD` and set `MAIL_MAILER=smtp` before inviting real users.

### 2. Build and start

```bash
docker compose build
docker compose up -d
# First boot runs migrations (RUN_MIGRATIONS=true).
docker compose exec app php artisan storage:link --force
docker compose exec app php artisan libri:create-admin
```

### 3. HTTPS

Already wired: DNS `A`/`AAAA` for `libri.lxi.be` must point at the VPS, ports `80:80` / `443:443` are the compose defaults, and Caddy solves ACME on first start. Certificates renew automatically (Caddy data volume). `SESSION_SECURE_COOKIE=true` is set.

HTTP-only local smoke test (no domain): set `CADDY_SITE_ADDR=0.0.0.0:8080` and `CADDY_HTTP_BIND=80:8080` in `.env`, then `docker compose up -d --force-recreate caddy`.

### 4. Queue, scheduler, health

| Service | Command | Purpose |
|---|---|---|
| `app` | `php-fpm` | API + SPA asset root |
| `queue` | `php artisan queue:work` | EPUB/PDF chapter extraction jobs |
| `scheduler` | `php artisan schedule:work` | Nightly expire + monthly earnings/payouts |
| `caddy` | Caddy 2 | TLS, SPA, `/api` proxy |
| `db` | MySQL 8.4 | Primary datastore |

Health check endpoint: `GET /up` (Laravel). Point Uptime Kuma at `https://libri.lxi.be/up`.

### 5. Admin account

```bash
docker compose exec app php artisan libri:create-admin
```

Admins must complete TOTP 2FA on first login (QR in the account security screen).

---

## Observability

| Tool | Role | Setup |
|---|---|---|
| Laravel logs | App errors / audit trail | `LOG_STACK=stderr,daily` in Docker (stdout + rotating files on the storage volume) |
| GlitchTip | Exception tracking (Sentry-compatible) | Set `GLITCHTIP_DSN` in `backend/.env.production`; SDK is `sentry/sentry-laravel` |
| Uptime Kuma | HTTP uptime / alerts | `docker compose --profile monitoring up -d uptime-kuma` → `http://127.0.0.1:3001`, monitor `/up` |
| Caddy access log | Edge requests | stdout of the `caddy` service |

Optional GlitchTip self-host: run their official compose stack on the same VPS (not bundled here) and paste the project DSN into `GLITCHTIP_DSN`.

---

## Backups (local restic)

```bash
export RESTIC_REPOSITORY=/var/backups/libri   # or s3:https://…
export RESTIC_PASSWORD=…
export MYSQL_PASSWORD=…                       # same as backend/.env.production
./scripts/backup.sh                           # mysqldump + storage/app + env samples
./scripts/restore.sh                          # restore latest snapshot
```

Schedule with cron, e.g. nightly at 02:30:

```cron
30 2 * * * cd /path/to/book-store && ./scripts/backup.sh >> /var/log/libri-backup.log 2>&1
```

Off-site replication (S3/B2 restic remote) is intentionally deferred until a bucket exists; keep the restic repository on a separate disk for now.

---

## CI & dependency updates

- **GitHub Actions** (`.github/workflows/ci.yml`): on push/PR to `main` — backend Pint + PHPUnit (SQLite), frontend oxlint + `tsc`/Vite build.
- **Dependabot** (`.github/dependabot.yml`): weekly Composer (backend), npm (frontend), GitHub Actions; monthly Docker base images.
- **Railway** deploys from `Alchimiste237/libri` on every push to `main` once the service is connected.

---

## Deliberate MVP gaps

The following PRD items were left open or out of the first release, matching the PRD's outstanding decisions:

- Final product name/branding (using **Libri**), subscription prices, minimum payout and exact “eligible revenue” definition (configurable, currently 2.5% processing fee subtracted before the 60% split).
- Payment provider selection and live Mobile Money/card integration (sandbox driver is production-shaped but simulated; signed webhooks supported).
- Email address verification (registration/login works, no SMTP is configured; mailer logs by default), password-reset emails, refunds/chargebacks, automatic recurring charges (readers renew from the subscription screen), advanced fraud detection (caps and daily limits are enforced, no device fingerprinting), recommendations/social reading, author premium plans, downloadable/offline reading. Catalogue search uses a MySQL/MariaDB FULLTEXT index on title/description/isbn (SQLite falls back to LIKE for tests).
- Reading units are chapters extracted from uploads; PDFs without a text layer are rejected because scanned pages cannot be watermarked or displayed as text.
