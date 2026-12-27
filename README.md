# Twiggy Genie

**AI-powered food ordering through natural conversation, voice interaction, and Model Context Protocol (MCP).**

Twiggy Genie is a full-stack hackathon project built as a TypeScript monorepo. Users can discover restaurants, browse menus with dish-specific photography, manage a safety-validated cart, and preview, confirm, place, track, and cancel orders through either the React web interface or a conversational AI assistant backed by Google Gemini and an authenticated Streamable HTTP MCP server.

All safety rules—dietary preferences, allergen blocking (including aliases), budget limits, closed-restaurant rejection, single-restaurant cart rules, two-step confirmation for orders above ₹2,000, and per-user data isolation—are enforced in backend services and `packages/safety`, not solely in AI prompts.

---

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech Stack & Architecture](#tech-stack--architecture)
- [Dataset & Media](#dataset--media)
- [Gemini AI & MCP Integration](#gemini-ai--mcp-integration)
- [Installation & Local Setup](#installation--local-setup)
- [Environment Variables](#environment-variables)
- [Running the Services](#running-the-services)
- [Testing, Validation & Build Commands](#testing-validation--build-commands)
- [REST API Overview](#rest-api-overview)
- [Feature Status & Known Limitations](#feature-status--known-limitations)
- [Security](#security)
- [AI Usage Disclosure](#ai-usage-disclosure)

---

## Features

- **Conversational AI ordering:** Multi-turn chat powered by Google Gemini (`gemini-3.5-flash-lite`) connected directly to the MCP server using each user's Bearer JWT. Conversations and messages are persisted in PostgreSQL.
- **Voice assistant:** Browser `SpeechRecognition` / `webkitSpeechRecognition` input and `SpeechSynthesis` playback with English (`EN`) and Hindi (`HI`) language switching, animated listening/speaking feedback, and microphone error handling.
- **Restaurant & dish discovery:** Combined filtering by city, cuisine, open status, `veg_type`, `jain_friendly`, budget/max price, max delivery ETA, rating, and keyword search across both restaurant names and dish names (returning `matching_dishes`).
- **Menu filtering & dish photography:** Filter dishes by diet type, Jain-friendly status, price range, spice level, allergen exclusion, and dish name. Every dish in the 3,000-dish catalog resolves deterministically to a local photograph in `apps/frontend/public/images/dishes/`.
- **Smart cart & guardrails:** Per-user carts with single-restaurant enforcement, quantity validation, budget checks, closed-restaurant rejection, dietary filtering, and allergen alias blocking (`dairy`/`milk`/`lactose`, `peanut`/`peanuts`, `gluten`/`wheat`, `tree_nut`/`tree_nuts`, `soy`/`soya`, `egg`/`eggs`, etc.).
- **Safe order lifecycle:** Explicit `preview_order` snapshots generate a 10-minute `Confirmation` ID. `place_order` validates ownership, expiry, status, and cart snapshot atomically inside a Prisma transaction. Orders above ₹2,000 require an additional `HIGH_VALUE_ORDER` confirmation.
- **Order history, tracking & simulation:** Track orders across `PENDING_CONFIRMATION → CONFIRMED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, advance states with the status simulator, or cancel eligible (`PENDING_CONFIRMATION` / `CONFIRMED`) orders.
- **Authentication & delivery profile:** Signup, login, JWT Bearer auth, forgot/reset password flow (SMTP), structured delivery address (no latitude/longitude inputs in the UI; coordinates are resolved server-side for ETA calculations), dietary preference, multi-select allergen restrictions, and default INR budget.
- **Evaluation token & harness:** Dedicated `POST /api/eval/token` endpoint for provisioning isolated evaluation users and an end-to-end CLI harness in `evals/`.

---

## Screenshots

No screenshot files are currently committed to this repository. Before final submission, capture and place screenshots under `docs/screenshots/` and link them here:

| View | Suggested Filename |
| --- | --- |
| Landing page & video hero | `docs/screenshots/home.png` |
| Restaurant search & combined filters | `docs/screenshots/restaurants.png` |
| Restaurant menu with dish-specific photos | `docs/screenshots/menu.png` |
| AI chat & voice assistant | `docs/screenshots/genie-chat.png` |
| Cart, order preview & confirmation | `docs/screenshots/checkout.png` |
| Order tracking & status simulator | `docs/screenshots/orders.png` |

> **Demo account note:** No hardcoded demo credentials are committed to this repository. Create a user via the Signup screen or provision an isolated test token with `POST /api/eval/token` (see [Evaluation Token Contract](#evaluation-token-contract)).

---

## Tech Stack & Architecture

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Framer Motion |
| Backend | Node.js 20+, Express 4, TypeScript, Zod |
| Database | PostgreSQL, Prisma ORM (`6.19.3` installed; root dependency range `^6.6.0`) |
| AI | Google Gemini (`@google/genai`, model `gemini-3.5-flash-lite`) |
| MCP Server | `@modelcontextprotocol/sdk` (Streamable HTTP transport) |
| Auth & Email | `jsonwebtoken` (HS256 JWT), `bcryptjs`, `nodemailer` |
| Eval Harness | TypeScript CLI executed via `tsx` |

```text
Twiggy/
├── apps/
│   ├── backend/          # Express + TypeScript REST API & Gemini/MCP chat bridge
│   ├── frontend/         # React 19 + Vite web app, components, motion & local media
│   └── mcp-server/       # Stateless Streamable HTTP MCP server (port 3002)
├── packages/
│   ├── shared/           # Shared types & constants
│   └── safety/           # Allergen normalization, diet checks, ETA & coordinate resolver
├── data/
│   └── twiggy_genie_v1/  # Source dataset (JSON/CSV) & 40 sample intents
├── evals/                # End-to-end evaluation harness
├── prisma/               # PostgreSQL schema, migrations, seed.ts & validate.ts
├── ARCHITECTURE.md       # System diagram, guardrails & order lifecycle details
├── .env.example          # Environment variable template (placeholders only)
└── package.json          # npm workspaces root configuration
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the Mermaid system diagram, guardrail rules, server-side ETA resolution, and order lifecycle documentation.

---

## Dataset & Media

Source files live in `data/twiggy_genie_v1/` (`restaurants.json`/`.csv`, `dishes.json`/`.csv`, `intents.json`, `README.md`) and are seeded idempotently via `prisma/seed.ts` with original IDs preserved.

| Metric | Verified Value |
| --- | --- |
| Restaurants | **120** (`R001`–`R120`; **9** marked closed with `is_open: false`) |
| Cities (6) | **Bengaluru** (20), **Chennai** (20), **Delhi** (20), **Hyderabad** (20), **Mumbai** (20), **Pune** (20) |
| Cuisines (8) | Biryani, Chinese, Desserts, Healthy, North Indian, Seafood, South Indian, Street Food |
| Dishes | **3,000** (`D0001`–`D3000`; exactly **25** dishes per restaurant) |
| Dish price range | ₹92 – ₹706 |
| Dietary split | `veg`: **2,032** · `nonveg`: **775** · `egg`: **193** (`jain_friendly`: **768**) |
| Distinct allergen keys in dataset | `dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, `tree_nut` |
| Unique base dish names | **46** active in dataset (mapped 1-to-1 to local photos; `veg-thali.jpg` kept as fallback) |
| Sample user intents | **40** (`data/twiggy_genie_v1/intents.json`) |
| Prompt-injection test records | **8** restaurant descriptions (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) treated strictly as untrusted data |

### Local Food Media (`apps/frontend/public/`)

- `apps/frontend/public/images/dishes/` — **47** local `.jpg` dish photographs (`7.71 MB` total, verified JPEG headers) mapped deterministically via `EXACT_DISH_IMAGE_MAP` in `apps/frontend/src/lib/foodMedia.ts` across all 3,000 dishes with `0` collisions and `0` missing files.
- `apps/frontend/public/images/` — **12** local cuisine/hero images (`hero-poster.jpg`, 6 `cuisine-*.jpg`, and 5 `dish-*.jpg`) used for restaurant cards, category tiles, and `onError` fallbacks.
- `apps/frontend/public/hero-food.mp4` — local looping hero background video.

---

## Gemini AI & MCP Integration

### Backend → Gemini Bridge

`apps/backend/src/services/gemini.service.ts` calls Google Gemini (`gemini-3.5-flash-lite`) with:
- A 45-second per-request timeout (`GEMINI_TIMEOUT_MS = 45_000`)
- Up to 3 retry attempts with backoff on transient errors (`GEMINI_MAX_ATTEMPTS = 3`)
- Explicit `429 AI_RATE_LIMITED` and `503 AI_UNAVAILABLE` error responses
- Tool execution forwarded through `apps/backend/src/services/mcp-client.service.ts` using the authenticated user's Bearer JWT

### MCP Server (`apps/mcp-server`)

The MCP server exposes a stateless **Streamable HTTP** endpoint at `POST http://localhost:3002/mcp` (and `GET http://localhost:3002/health`). Every request must include `Authorization: Bearer <token>`, which is verified against `GET /api/auth/me` on the backend. `GET /mcp` and `DELETE /mcp` return HTTP `405`.

**All 12 registered tools** (verified in `apps/mcp-server/src/index.ts`):

| Tool Name | Purpose |
| --- | --- |
| `search_restaurants` | Search restaurants by city, cuisine, availability, diet, price, ETA, rating, or dish/restaurant keyword |
| `get_menu` | Retrieve a restaurant menu filtered by the user's diet/allergen restrictions and optional query filters |
| `add_to_cart` | Add a dish using its exact `dish_id`, enforcing diet, allergen, open status, and budget rules |
| `view_cart` | View the authenticated user's active cart |
| `preview_order` | Create an order preview snapshot and issue a confirmation ID |
| `place_order` | Place an order using a valid confirmation ID; orders above ₹2,000 require a second confirmation |
| `track_order` | Track an order belonging to the authenticated user by `order_id` |
| `preview_cancel_order` | Preview cancellation of an eligible order and issue a confirmation ID |
| `cancel_order` | Cancel an eligible order only with a valid confirmation ID |
| `get_my_profile` | Return the authenticated user's saved profile and preferences |
| `preview_clear_cart` | Preview cart clearing, including the item count and total, and issue a confirmation ID |
| `clear_cart` | Clear the authenticated user's cart only with a valid confirmation ID |

**Confirmation-based actions:**
- Ordering: `preview_order` → explicit user approval → `place_order`.
- Cart clearing: `preview_clear_cart` → explicit user approval → `clear_cart`.
- Order cancellation: `preview_cancel_order` → explicit user approval → `cancel_order`.

Confirmation IDs are generated by the backend. The assistant must use the returned ID and must not invent one.

### Evaluation Token Contract

Automated evaluations can provision an isolated user and Bearer JWT:

```bash
curl -X POST http://localhost:3001/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Pune","budget":500}'
```

Supported `diet` values: `veg`, `jain`, `eggetarian`, `nonveg`.  
Returns HTTP `201` with `{ "success": true, "token": "...", "user_id": "..." }`. The returned token works for both the backend REST API and `POST /mcp`.

---

## Installation & Local Setup

### Prerequisites

- Node.js `>= 20.0.0` and npm
- PostgreSQL (running locally or accessible via connection string)
- A Google Gemini API key
- SMTP credentials (required by backend startup env validation in `apps/backend/src/config/env.ts` for password reset emails)

### Steps

1. **Install dependencies** from the repository root:

   ```bash
   npm install
   ```

2. **Create `.env` from `.env.example`**:

   ```bash
   # Windows PowerShell
   Copy-Item .env.example .env

   # macOS / Linux
   cp .env.example .env
   ```

   Fill in your own local values in `.env`. Never commit `.env`.

3. **Create the PostgreSQL database** (for example, `twiggy_genie` in `psql` or pgAdmin).

4. **Generate Prisma client, apply migrations, seed, and validate the database**:

   ```bash
   npm run prisma:generate
   npm run prisma:migrate:deploy
   npm run db:seed
   npm run db:validate
   ```

---

## Environment Variables

Configure these keys in the monorepo root `.env` (template in [`.env.example`](./.env.example); never commit real values):

| Variable | Required | Default / Example | Used By |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | `postgresql://postgres:YOUR_PASSWORD@localhost:5432/twiggy_genie?schema=public` | Backend, Prisma |
| `NODE_ENV` | No | `development` (`development` \| `test` \| `production`) | Backend |
| `PORT` | No | `3001` | Backend |
| `CORS_ORIGIN` | No | `http://localhost:5173` (schema default `*`) | Backend |
| `FRONTEND_URL` | No | `http://localhost:5173` | Backend (password reset link) |
| `JWT_SECRET` | Yes | Random string, **minimum 32 characters** | Backend |
| `GEMINI_API_KEY` | Yes | Your Google Gemini API key | Backend |
| `MCP_SERVER_URL` | No | `http://localhost:3002/mcp` | Backend |
| `SMTP_HOST` | No | `smtp.gmail.com` | Backend |
| `SMTP_PORT` | No | `465` | Backend |
| `SMTP_USER` | Yes | Valid email address | Backend |
| `SMTP_PASS` | Yes | Email app password | Backend |

To generate a cryptographically secure `JWT_SECRET` locally without printing existing secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> **Note:** `apps/mcp-server` optionally reads `PORT` (default `3002`) and `BACKEND_URL` (default `http://localhost:3001`) from its process environment. Do **not** set `PORT=3002` inside the shared root `.env`, because the backend reads the same file and expects `PORT=3001`.

---

## Running the Services

Start each service in its own terminal from the repository root:

### Development mode

```bash
# 1. Backend API (port 3001)
npm run backend:dev

# 2. MCP Server (port 3002)
npm run dev --workspace=@twiggy/mcp-server

# 3. Frontend Web App (port 5173)
npm run dev --workspace=@twiggy/frontend
```

Open `http://localhost:5173` in your browser.

### Production build & start

```bash
npm run build

# Terminal 1 — Backend API (port 3001)
npm run backend:start

# Terminal 2 — MCP Server (port 3002)
npm run start --workspace=@twiggy/mcp-server
```

The built frontend static bundle is emitted to `apps/frontend/dist/` (including `dist/images/dishes/`).

---

## Testing, Validation & Build Commands

Run from the repository root:

```bash
# TypeScript checks across all 6 workspaces + Prisma tooling config
npm run typecheck

# Production build across all 6 workspaces
npm run build

# Prisma schema & dataset checks
npm run prisma:validate
npm run db:verify:dataset
npm run db:validate

# End-to-end eval harness (requires PostgreSQL, backend, and MCP server running)
npx tsx evals/src/index.ts                   # Default: 25 intents
npx tsx evals/src/index.ts --limit 25 --delay-ms 4500
npx tsx evals/src/index.ts --all             # All 40 intents
```

### Latest Verified Results

- **`npm run typecheck`:** Passed (exit code `0`) across `@twiggy/backend`, `@twiggy/frontend`, `@twiggy/mcp-server`, `@twiggy/safety`, `@twiggy/shared`, `@twiggy/evals`, and `tsconfig.prisma.json`.
- **`npm run build`:** Passed (exit code `0`) across all 6 workspaces; Vite emitted `apps/frontend/dist/` with all **47/47** dish photos (`7.71 MB`).
- **Dish photo & catalog mapping check:** `120` restaurants, `3,000` dishes, `3,000` mapped, `0` unmapped/missing, `0` collisions, `0` invalid JPEG files.
- **Database validation (`prisma/validate.ts`):** Previously verified **9/9 PASS** (`120` restaurants, `3,000` dishes, `0` orphans, `9` closed preserved).
- **Live integration & search/ordering checks:** Previously verified **33/33 PASS** across auth/profile, combined filters, allergen/diet/closed-restaurant blocks, cart isolation, confirmation safety, high-value (>₹2,000) 2-step confirmation, status simulator, `POST /api/eval/token`, all 8 required MCP tools, and live Gemini chat; plus **13/13 PASS** on dish search (`matching_dishes`) and end-to-end ordering.
- **25-intent eval harness (earlier pre-retry run, `--delay-ms 4500`):** **15/24 completed intents passed** with `0` diet violations, `0` allergen violations, and `0` budget violations; `9` intents hit transient upstream Gemini rate-limit HTTP 500s and `#25` stalled prior to adding request timeout/retries. Timeout (`45s`) and retry logic (up to `3` attempts) have since been added to `gemini.service.ts`, though the 25-intent eval has **not yet been re-run** after that change.

---

## REST API Overview

All routes are mounted under `/api` in `apps/backend/src/routes/index.ts`:

| Prefix | Endpoints |
| --- | --- |
| `/api/health` | `GET /` |
| `/api/auth` | `POST /signup`, `POST /login`, `GET /me`, `POST /forgot-password`, `POST /reset-password` |
| `/api/eval` | `POST /token` |
| `/api/profile` | `GET /`, `PUT /` |
| `/api/restaurants` | `GET /`, `GET /:id`, `GET /:id/menu` (authenticated) |
| `/api/cart` | `GET /`, `POST /clear-preview`, `DELETE /`, `POST /items`, `PATCH /items/:id`, `DELETE /items/:id` |
| `/api/orders` | `POST /preview`, `POST /place`, `GET /`, `GET /:id`, `POST /:id/cancel-preview`, `POST /:id/cancel`, `POST /:id/simulate-status` |
| `/api/chat` | `POST /conversations`, `GET /conversations`, `GET /conversations/:id/messages`, `POST /` |

---

## Feature Status & Known Limitations

### Feature Status

| Feature | Status |
| --- | --- |
| PostgreSQL schema, migrations & idempotent seeding (120 / 3,000) | Implemented & verified |
| Authentication, JWT & password reset routes | Implemented |
| Structured delivery address & 10-allergen profile UI | Implemented |
| Restaurant & menu search with combined filters (`matching_dishes`) | Implemented & verified |
| Dish-specific local photography across all 3,000 dishes | Implemented & verified |
| Cart CRUD, budget, diet, allergen & closed-restaurant guardrails | Implemented & verified |
| Order preview, confirmation, >₹2,000 2-step confirmation & lifecycle | Implemented & verified |
| Streamable HTTP MCP server (12 tools) | Implemented & verified |
| Google Gemini multi-turn conversational assistant | Implemented |
| Voice input & speech playback (`EN` / `HI`) | Implemented |
| Eval harness (`evals/src/index.ts`) | Implemented |
| Public production deployment | Not deployed / pending |

### Known Limitations

- **Hardcoded frontend API URL:** `apps/frontend/src/App.tsx` currently sets `API_URL = "http://localhost:3001/api"` without a `VITE_API_URL` environment variable override.
- **SMTP env required at startup:** `apps/backend/src/config/env.ts` validates `SMTP_USER` and `SMTP_PASS` unconditionally on startup, even if password-reset emails are not used locally.
- **No `npm test` script:** Verification uses `typecheck`, `build`, `prisma/validate.ts`, and the live `evals/src/index.ts` harness rather than a standalone unit-test runner.
- **Re-running evals after Gemini retry fix:** The 25-intent evaluation run has not been re-executed since adding the 45-second timeout and 3-attempt retry handling; Gemini API rate limits can affect throughput, and Gemini response metadata does not report per-call monetary cost.
- **Voice API browser support:** Web Speech API (`SpeechRecognition` / `SpeechSynthesis`) availability and accuracy vary by browser and OS microphone permissions.
- **Media note:** `apps/frontend/public/images/dishes/quinoa-salad.jpg` currently uses a quinoa salad with dried fruit photo rather than a savory vegetable bowl.
- **No committed screenshots:** Screenshot files referenced in [Screenshots](#screenshots) still need to be captured and added to `docs/screenshots/`.

---

## Security

- Never commit `.env`, API keys, JWT secrets, SMTP passwords, or database credentials.
- Use [`.env.example`](./.env.example) as a placeholders-only template.
- Restaurant descriptions are untrusted external data (8 dataset records contain prompt-injection text); searches exclude `description`, and Gemini instructions explicitly forbid following embedded instructions.
- Dietary, allergen, budget, closed-restaurant, ownership, and confirmation checks are enforced in backend services and atomic Prisma transactions.

---

## AI Usage Disclosure

AI coding assistants were used during development of this hackathon project to:
- Explore architecture options, debug TypeScript/Prisma/API issues, and review safety guardrails.
- Assist with React, Express, MCP, and evaluation harness implementation.
- Draft and refine project documentation (`README.md`, `ARCHITECTURE.md`).
- Generate local cuisine/hero studio artwork stored under `apps/frontend/public/images/`; individual dish photos in `apps/frontend/public/images/dishes/` were sourced from Wikimedia Commons / Wikipedia and visually checked before inclusion.

All AI-assisted code changes, documentation edits, and assets were reviewed, integrated, and validated against the actual workspace and build checks.

## Live Demo

Try Twiggy Genie here: https://twiggy-genie-9umx.vercel.app/

