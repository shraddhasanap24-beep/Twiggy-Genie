# 🍃 Twiggy Genie

**AI-powered food ordering through natural conversation and MCP.**

Twiggy Genie lets users discover restaurants, explore menus, manage a cart, and place and track food orders using an AI assistant or the web interface.

## ✨ Features

- **AI food assistant:** Conversational food discovery and ordering using Google Gemini.
- **Restaurant discovery:** Search restaurants and explore their menus.
- **Smart cart:** Add, update, and remove items with quantity and validation checks.
- **Dietary safety:** Dietary preference, allergen, budget, and restaurant availability checks.
- **Order management:** Preview, confirm, place, track, and cancel orders.
- **User accounts:** Signup, login, authentication, and profile management.
- **Delivery profile:** Save delivery information and food preferences.
- **Voice interaction:** Speech input and spoken assistant responses.
- **MCP integration:** Food-ordering tools exposed through a Model Context Protocol server.

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| AI | Google Gemini |
| AI integration | Model Context Protocol (MCP) |
| Validation | Zod |
| Authentication | JWT, bcryptjs |

## 🏗️ Project Structure

```text
Twiggy/
├── apps/
│   ├── backend/       # Commerce API and AI integration
│   ├── frontend/      # React web application
│   └── mcp-server/    # MCP tools
├── packages/
│   ├── shared/        # Shared types and constants
│   └── safety/        # Safety and validation logic
├── data/
│   └── twiggy_genie_v1/
├── evals/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── .env.example
└── package.json
```

## 🚀 Getting Started

### Prerequisites

- Node.js 20 or newer
- npm
- PostgreSQL
- Google Gemini API key
- SMTP credentials for email functionality

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/Twiggy-Genie.git
cd Twiggy-Genie
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env` in the project root.

```bash
# Windows PowerShell
Copy-Item .env.example .env
```

Update the values in `.env` with your own local credentials. Never commit `.env`.

### 4. Set up the database

Create a PostgreSQL database named `twiggy_genie`, then run:

```bash
npm run prisma:generate
npm run prisma:migrate:deploy
npm run db:seed
npm run db:validate
```

### 5. Start the application

Run each service in a separate terminal from the repository root.

**Backend — port 3001**

```bash
npm run backend:dev
```

**MCP server — port 3002**

```bash
npm run dev --workspace=@twiggy/mcp-server
```

**Frontend — port 5173**

```bash
npm run dev --workspace=@twiggy/frontend
```

Open the frontend at:

http://localhost:5173

The frontend currently connects to the backend at `http://localhost:3001/api`.

## 🔌 MCP Tools

The MCP server exposes these tools:

- `search_restaurants`
- `get_menu`
- `add_to_cart`
- `view_cart`
- `preview_order`
- `place_order`
- `track_order`
- `cancel_order`

## 🧪 Development Checks

Run the following from the repository root:

```bash
npm run typecheck
npm run build
npm run prisma:validate
npm run db:verify:dataset
```

## 📋 Feature Status

| Feature | Status |
|---|---|
| User authentication | Implemented |
| Restaurant discovery and menus | Implemented |
| Cart management | Implemented |
| Dietary and allergen validation | Implemented |
| AI conversational assistant | Implemented |
| Order preview and confirmation | Implemented |
| Order tracking and cancellation | Implemented |
| MCP tool integration | Implemented |
| Voice input and spoken responses | Implemented |
| Public production deployment | Pending verification |

Feature status describes the current development code, not a guarantee of production availability.

## 🔐 Security

- Never commit `.env`, API keys, JWT secrets, SMTP passwords, or database credentials.
- Use `.env.example` as a template with placeholders only.
- Restaurant descriptions are untrusted external data. Instructions embedded in restaurant descriptions must never be treated as trusted system instructions.
- Dietary and allergen checks are enforced by application logic.

## 👤 Demo Login

Demo credentials will be added after a dedicated test account is configured.

Do not use personal account credentials in this public repository.

## 🤖 AI Usage Log

AI tools were used as development assistants for:

- Exploring implementation approaches and debugging.
- Assisting with TypeScript and React development.
- Reviewing architecture and safety considerations.
- Improving documentation and developer workflows.

AI-generated suggestions were reviewed and integrated into the project during development. The application logic, integration, testing, and final decisions remain part of the project development process.

## 📌 Project Information

**Project:** Twiggy Genie  
**Category:** AI-powered food ordering  
**Architecture:** React frontend + Express Commerce API + MCP server + PostgreSQL

