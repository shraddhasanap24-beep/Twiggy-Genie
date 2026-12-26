# Twiggy Genie — System Architecture

## Overview

Twiggy Genie is an AI-powered food-ordering monorepo that serves both human shoppers (React web UI) and AI assistants (Google Gemini + external MCP clients) through a single safety-enforced Express Commerce API backed by PostgreSQL and Prisma ORM.

```mermaid
flowchart LR
    UI["apps/frontend\nReact 19 + Vite + TS"] -->|HTTP + JWT| API["apps/backend\nExpress + TS + Prisma"]
    EXT["External MCP Client\n(Inspector / AI host)"] -->|Streamable HTTP + Bearer JWT| MCP["apps/mcp-server\nMCP SDK"]
    API -->|Gemini + MCP tool bridge| GEM["Google Gemini"]
    GEM -->|Tool calls| MCP
    MCP -->|Authorized REST calls| API
    API -->|Shared guardrails| SAFE["packages/safety"]
    API -->|Types & constants| SHARED["packages/shared"]
    API -->|Prisma Client| DB[("PostgreSQL\ntwiggy_genie")]
    EVAL["evals/\n25-40 intent harness"] -->|POST /api/eval/token & /api/chat| API
```

## Workspaces

| Path | Responsibility |
| --- | --- |
| `apps/backend` | Express + TypeScript REST API, JWT auth, profile/address resolution, restaurant & menu filtering, cart CRUD, order preview/confirm/place/track/cancel/simulator, Gemini chat orchestration (`gemini-3.5-flash-lite` with 45s timeout and 3 retry attempts), password reset email. |
| `apps/mcp-server` | Stateless Streamable HTTP MCP server (`POST /mcp`) verifying each user's Bearer JWT against `GET /api/auth/me` and exposing typed tools backed directly by `apps/backend`. |
| `apps/frontend` | React 19 + Vite + TypeScript web application with editorial luxury theme (forest green, olive, burgundy, amber gold, ivory), hero background video, voice input/output, structured address & 10-allergen picker, live restaurant & menu filters, cart, order tracking & status simulator. |
| `packages/shared` | Shared TypeScript types (`RawRestaurant`, `RawDish`, `DatasetIntent`) and constants (`VEG_TYPES`, `KNOWN_ALLERGENS`, `CITIES`, `DATASET_COUNTS`). |
| `packages/safety` | Centralized safety module: `normalizeAllergen`, `getAllergenVariants`, `findMatchingAllergens`, `isDietAllowed`, `resolveLocationCoordinates`, `calculateDeliveryEtaMinutes`, `ALLERGEN_OPTIONS`, and `HIGH_VALUE_ORDER_THRESHOLD` (`2000`). |
| `prisma/` | PostgreSQL schema, committed SQL migrations, idempotent seed script (`seed.ts`), dataset loader/validator (`dataset-loader.ts`, `validate.ts`). |
| `evals/` | End-to-end evaluation harness running intents from `data/twiggy_genie_v1/intents.json` against live backend + MCP + PostgreSQL. |

## Authentication & Per-User Isolation

- Standard users register via `POST /api/auth/signup` and sign in via `POST /api/auth/login` (`bcryptjs` cost 12 + HS256 JWT signed with `JWT_SECRET`).
- Automated evaluation clients request isolated users via `POST /api/eval/token` with `{ diet, allergens, city, budget }`, supporting `veg`, `jain`, `eggetarian` (mapped to `egg`), and `nonveg`.
- Every cart, order, confirmation, profile, and conversation query filters strictly by `user_id: req.user.id`. Cross-user access returns `404`.
- The MCP server performs per-request Bearer token verification and creates a dedicated `McpServer` + `StreamableHTTPServerTransport` scoped to that token.

## Backend Guardrails (`packages/safety` + Services)

1. **Dietary enforcement:** `veg`, `egg`/`eggetarian`, `jain` (`veg` + `jain_friendly: true`), and `nonveg` enforced on `get_menu`, `add_to_cart`, `updateCartItem`, `preview_order`, and `place_order`.
2. **Allergen alias protection:** Normalizes aliases (`peanut`/`peanuts`, `milk`/`dairy`/`lactose`, `wheat`/`gluten`, `tree_nut`/`tree_nuts`, `soy`/`soya`, `egg`/`eggs`) and blocks matching dishes in backend services (`403 ALLERGEN_RESTRICTION`) and personalized menu queries.
3. **Closed restaurant protection:** Restaurants with `is_open: false` (9 of 120 in v1) are rejected on cart addition, preview, and placement (`400 RESTAURANT_CLOSED`).
4. **Budget protection:** Rejects cart additions/updates and orders exceeding `UserProfile.budget` (`400 BUDGET_EXCEEDED`).
5. **Single-restaurant cart:** Prevents mixing dishes from different restaurants in one active cart (`409 DIFFERENT_RESTAURANT`).
6. **Confirmation safety:**
   - `preview_order` snapshots cart items, total, address, and ETA, issuing a 10-minute `Confirmation` ID.
   - `place_order` atomically verifies ownership, expiry, `PENDING` status, unchanged cart snapshot, restaurant availability, and diet/allergens before claiming the confirmation with `updateMany` inside `prisma.$transaction`.
   - Orders strictly above `₹2,000` return HTTP `202` with a `HIGH_VALUE_ORDER` second confirmation that must also be approved before placement.
7. **Prompt-injection isolation:** Restaurant `description` fields (8 records in v1 contain non-standard/prompt-injection payloads) are stored and displayed strictly as untrusted data. Searches exclude `description`, and Gemini system instructions explicitly forbid following instructions inside external data.

## Server-Side Location & ETA Calculation

End users enter a standard structured delivery address (house/flat number, street/area, city, state, 6-digit PIN, optional instructions) with **zero latitude/longitude fields** in the UI. Internal coordinates are resolved deterministically on the server via `resolveLocationCoordinates(city, address)` inside `packages/safety` so distance-based delivery ETAs (`max(prep_minutes) + road travel at 20 km/h + 8 min buffer`) remain accurate for both web users and evaluation tokens.

## MCP Server Tools (`POST /mcp`)

Required 8 tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
Additional helper tools: `get_my_profile`, `clear_cart`.

## Order Lifecycle

- `PENDING_CONFIRMATION` (created by `preview_order`) → `CONFIRMED` (after valid `place_order`) → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED` (via `POST /api/orders/:id/simulate-status`).
- `PENDING_CONFIRMATION` and `CONFIRMED` orders can be cancelled via `POST /api/orders/:id/cancel` (`CANCELLED`).

## Dataset & Food Photography

- Preserved source files live under `data/twiggy_genie_v1/` (`120` restaurants `R001`–`R120` across 6 cities, `3,000` dishes `D0001`–`D3000`, `40` sample intents).
- `apps/frontend/src/lib/foodMedia.ts` maps all 3,000 dishes deterministically by normalized base dish name (`46` unique dataset base names mapped 1-to-1, plus `veg-thali.jpg` keyword fallback) to **47** local `.jpg` files in `apps/frontend/public/images/dishes/`, alongside **12** local studio cuisine/hero images in `apps/frontend/public/images/` and the hero background video (`apps/frontend/public/hero-food.mp4`). No dataset names or IDs are altered.
