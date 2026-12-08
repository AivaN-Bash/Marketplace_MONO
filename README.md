# MONO/VAULT — Editorial Marketplace & Control Room

Full-stack editorial fashion & objects marketplace built with **React 19 + TypeScript + Vite** on the frontend and **Java 17 + Spring Boot 3.4 + Neon PostgreSQL** on the backend, deployed together as two container services on **Vercel Services (`sin1`)**.

Live production: [marketplacemono.vercel.app](https://marketplacemono.vercel.app)

---

## Highlights

- **POISE Editorial Hero:** Full-HD layered Milan Duomo & character composition with `POISE` serif typography behind the cathedral spires, looping animated birds launching from her palm, and a mobile-friendly scroll-down cue.
- **Storefront & Shop:**
  - Homepage (`/`) showcases **New Arrivals** (with smooth scroll reveal) and **Featured Items** curated from the admin panel.
  - Full catalog (`/shop`) supports live search, category filtering, sorting, and in-stock filtering.
  - POISE-themed **Product Quick-View Modal** (Apple-style bottom sheet on mobile) and **Shopping Bag Drawer** with an animated **MONO Dispatch** checkout button wired to `/api/orders`.
- **Effortless Admin Control Room (`/admin`):**
  - **Products & Featured:** Live KPI counters, search & filters (`All`, `Featured`, `Out of stock`), one-click multi-featured toggles, inline `- / +` stock steppers, and delete confirmation.
  - **Add Product:** Built-in photo cropper (`react-easy-crop`) saving persistent compressed WebP images.
  - **Orders & Overview:** Live order log (`GET /api/admin/orders`) with status updates (`pending`, `paid`, `shipped`, `cancelled`) and real revenue / store health metrics.
- **Two-Layer RAM Caching (Fast Neon Cold Starts):**
  - **Browser RAM + `localStorage`** (`src/lib/catalogCache.ts`, `src/hooks/useCatalog.ts`) renders the last catalog snapshot immediately on frame 0 while revalidating live stock in the background.
  - **Server JVM RAM cache** (`CatalogCacheService`) serves published catalog reads in milliseconds (`Cache-Control: public, max-age=15, stale-while-revalidate=300`) without waking sleeping Neon compute, and invalidates cleanly after DB commit (`TransactionSynchronization.afterCommit`) on every admin write or order checkout.
- **Hardened Backend & Database:**
  - Flyway migrations `V1`–`V6` including foreign-key, partial catalog, order-status, and case-insensitive admin email indexes (`V6__add_performance_indexes.sql`).
  - Canonical UUID lock ordering in `OrderController` prevents concurrent checkout deadlocks; duplicate line items merge cleanly and roll back atomically on insufficient stock (`409 Conflict`).
  - Global `ApiExceptionHandler` returns clean JSON errors, validates image URL schemes/sizes, and rejects negative stock/price inputs (`400 Bad Request`).

---

## Project Structure

```text
├── src/
│   ├── App.tsx                      # Routing, auth session checks, cart state
│   ├── hooks/useCatalog.ts          # Stale-while-revalidate catalog hook
│   ├── lib/
│   │   ├── catalogCache.ts          # Browser RAM + localStorage snapshot cache
│   │   └── products.ts              # API item -> UI product mapper
│   ├── components/
│   │   ├── StorefrontHero.tsx/.css  # Full-HD layered POISE hero + looping birds
│   │   ├── StorefrontNav.tsx        # Floating frosted pill navigation
│   │   ├── ArrivalsRail.tsx         # New arrivals rail with scroll reveal
│   │   ├── CatalogSection.tsx       # Featured homepage & full /shop catalog
│   │   ├── ProductDialogs.tsx       # Product quick-view modal & image cropper
│   │   ├── CartDrawer.tsx           # Shopping bag drawer + demo QR checkout
│   │   ├── DispatchOrderButton.*    # Animated MONO courier checkout button
│   │   ├── FlowActionButton.*       # Kinetic POISE-themed CTA button
│   │   ├── AdminDashboard.tsx/.css  # Admin Control Room (Products, Overview, Orders)
│   │   ├── AdminLogin.tsx           # Admin authentication screen
│   │   └── CustomerAccount.tsx      # Customer sign-in / registration screen
│   └── style.css                    # Core storefront, modal, drawer, and auth styles
├── backend/
│   ├── Dockerfile                   # Temurin 17 JRE with lean RAM & fast startup flags
│   ├── pom.xml                      # Spring Boot 3.4, JDBC, Security, Flyway, JJWT
│   └── src/main/
│       ├── java/com/monovault/
│       │   ├── api/                 # Item, Order, Admin, Auth, Health, ApiExceptionHandler
│       │   ├── auth/                # JwtService, JwtAuthFilter
│       │   ├── cache/               # CatalogCacheService (JVM RAM + after-commit invalidation)
│       │   └── config/              # SecurityConfig, AdminBootstrap, DemoCustomerBootstrap
│       └── resources/
│           ├── application.properties
│           ├── application-neon.properties  # Neon HikariCP scale-to-zero tuning
│           └── db/migration/        # Flyway V1–V6 PostgreSQL migrations
├── nginx/default.conf.template      # Gzip + immutable asset caching + SPA fallback
├── Dockerfile                       # Multi-stage Vite build -> Nginx container
└── vercel.json                      # Vercel Services config (sin1 region)
```

---

## Local Development

### Prerequisites
- Node.js 20+
- Java 17+ & Maven 3.9+

### Run Frontend & API

```bash
# Terminal 1 — Frontend (http://localhost:5173)
npm install
npm run dev

# Terminal 2 — Spring Boot API with in-memory H2 (http://localhost:8080)
npm run api:dev
```

### Build & Tests

```bash
# Frontend typecheck & production build
npm run build

# Backend integration tests (requires JDK 17+)
npm run api:test

# Format frontend source
npm run format
```

### Local Demo Accounts (H2 dev profile only)

| Role | Login ID | Password | Route |
| --- | --- | --- | --- |
| Admin | `admin` | `admin123` | `/admin` |
| Customer | `demo.customer@monovault.local` | `customer123` | `/account` |

> Demo accounts are automatically disabled in the `neon` production profile.

---

## Production Deployment (Vercel `sin1` + Neon)

`vercel.json` deploys two container services in Singapore (`sin1`, co-located with Neon `ap-southeast-1`):
- `/api/*` → `backend` (Spring Boot container)
- `/*` → `storefront` (Nginx container serving Vite build)

### Required Vercel Environment Variables

| Variable | Description |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `neon` |
| `PORT` | `8080` |
| `DATABASE_URL` | Neon JDBC connection URL (`jdbc:postgresql://...`) |
| `DATABASE_USERNAME` | Neon database user |
| `DATABASE_PASSWORD` | Neon database password |
| `JWT_SECRET` | Random secret (at least 32 characters) |
| `ADMIN_EMAIL` | Production admin email (username before `@` also works) |
| `ADMIN_PASSWORD` | Production admin password |

Enable **System Environment Variables** in Vercel Project Settings so `SecurityConfig` automatically trusts production, branch, and deployment hostnames for credentialed CORS cookies.
