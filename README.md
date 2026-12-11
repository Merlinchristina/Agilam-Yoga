# Agilam Yoga Centre — Website & Admin Portal

Separated **Frontend** (Public Website + Standalone Admin Portal) and **Backend** (Express + SQLite API) organized in a single repository so each side can be installed, developed, built, and deployed independently.

## Project Structure

```text
agilam-yoga-centre/
├── frontend/                  # React + Vite + Tailwind (Public Website & Admin Portal)
│   ├── admin/                 # Admin Portal entry HTML & bootstrap
│   ├── public/                # Static SEO files (robots.txt, sitemap.xml)
│   ├── src/                   # Public & Admin React components, pages, context, API client
│   ├── tests/                 # Frontend unit tests
│   ├── package.json
│   ├── vite.config.ts         # Public Website Vite config (port 5173)
│   └── vite.admin.config.ts   # Admin Portal Vite config (port 5174)
├── backend/                   # Node.js + Express + SQLite API
│   ├── config/                # Environment & origin configuration
│   ├── data/                  # SQLite database & automated backups (gitignored)
│   ├── db/                    # Schema, seeders & query helpers
│   ├── middleware/            # JWT auth & password hashing
│   ├── routes/                # Public & Admin API routes
│   ├── services/              # Storage, backup, logger & WhatsApp helpers
│   ├── supabase/              # Optional Supabase storage SQL migrations
│   ├── tests/                 # Backend unit tests
│   ├── uploads/               # Seeded & uploaded media (custom/ is gitignored)
│   ├── index.ts               # Express server entrypoint (port 4000)
│   └── package.json
├── .github/workflows/         # CI/CD verification & deployment workflow
├── .gitignore
├── package.json               # Root convenience scripts
└── PRODUCTION_INFRASTRUCTURE.md
```

## Independent Setup & Commands

### 1. Backend (`backend/`)
```bash
cd backend
cp .env.example .env   # Configure secrets & origins if not already present
npm install
npm run dev            # Starts Express API on http://localhost:4000
```
Other backend scripts:
- `npm run typecheck` — TypeScript check (`tsc -p tsconfig.json --noEmit`)
- `npm run build` — Compile backend TypeScript to `backend/dist/`
- `npm test` — Run backend Vitest suite

### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev:web        # Starts Public Website on http://localhost:5173
npm run dev:admin      # Starts Admin Portal on http://localhost:5174
```
Other frontend scripts:
- `npm run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm run build` — Build both Public Website (`frontend/dist/`) and Admin Portal (`frontend/dist-admin/`)
- `npm test` — Run frontend Vitest suite

## Root Convenience Commands
From the repository root:
- `npm run install:all` — Install dependencies in both `backend/` and `frontend/`
- `npm run typecheck` — Typecheck both `frontend/` and `backend/`
- `npm test` — Run both `frontend/` and `backend/` test suites
- `npm run build` — Typecheck backend and build both frontend apps
