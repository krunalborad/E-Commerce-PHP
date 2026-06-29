# LUXE MARKET — E-Commerce Store

A premium multi-category e-commerce store selling clothing, electronics, watches, shoes, and accessories. Features a full shopping cart, checkout flow, order history, and admin dashboard.

## Run & Operate

- `artifacts/api-server: API Server` workflow — runs the PHP 8.3 backend (`php -S`)
- `artifacts/shop: web` workflow — runs the React/Vite storefront (port from `$PORT`)
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks from OpenAPI spec
- `pnpm --filter @workspace/shop run typecheck` — typecheck the frontend

## Stack

- **Frontend:** React 19 + Vite, TanStack React Query, Wouter, Framer Motion, Tailwind CSS v4, shadcn/ui
- **Backend:** PHP 8.3 built-in development server
- **Database:** SQLite (via PHP PDO), stored at `php-backend/data/shop.db`
- **API codegen:** Orval (from OpenAPI spec in `lib/api-spec/openapi.yaml`)
- **Auth:** Base64-encoded JSON token (demo-grade; no signing)

## Where things live

- `php-backend/index.php` — entire PHP REST API (router + handlers + SQLite schema + seed data)
- `php-backend/data/shop.db` — SQLite database (auto-created on first run)
- `lib/api-spec/openapi.yaml` — single source of truth for all API contracts
- `lib/api-client-react/src/generated/` — generated React Query hooks (do not edit)
- `artifacts/shop/src/` — React storefront source
- `artifacts/api-server/.replit-artifact/artifact.toml` — PHP server workflow config

## Architecture decisions

- PHP built-in server (`php -S`) serves the REST API at `/api`. This is not production-grade; for production use nginx + PHP-FPM.
- SQLite is used instead of PostgreSQL for the PHP backend (zero-config). The Node.js `lib/db` package (Drizzle + Postgres) exists in the monorepo but is unused.
- Cart uses a client-generated `session_id` stored in localStorage. No login required to shop.
- The OpenAPI spec and codegen pipeline (Orval) remain the single source of truth for typed frontend hooks.
- The Node.js `artifacts/api-server` artifact.toml was repurposed to run the PHP server at `/api`.

## Product

- **Homepage** — hero banner, category cards, featured products grid, newsletter signup
- **Product listing** (`/products`) — filter by category, search, sort (price, rating, name)
- **Product detail** (`/products/:id`) — full description, add-to-cart, star ratings, reviews
- **Cart** (`/cart`) — live item count in header, quantity controls, remove items, order total
- **Checkout** (`/checkout`) — shipping form, order summary, place order
- **Order history** (`/orders`) — session-scoped order list
- **Order detail** (`/orders/:id`) — item breakdown, status, shipping info
- **Admin dashboard** (`/admin`) — revenue, product/order counts, recent orders, top products

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after changing `openapi.yaml`
- PHP server must be started from `/home/runner/workspace` (absolute path in artifact.toml) because the workflow changes directory
- `php-backend/data/` is gitignored-style — the SQLite DB is recreated with seed data if deleted
- Do not use `php -S` in production; it is single-threaded and not hardened

## Pointers

- See the `pnpm-workspace` skill for workspace structure and TypeScript setup
- API spec: `lib/api-spec/openapi.yaml`
- PHP backend: `php-backend/index.php` (monolithic, single file)
