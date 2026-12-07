# ClientFlow CRM — Project Context

> Handoff document for an AI coding agent taking over the frontend redesign.
> Generated from source inspection. No code was modified to produce this.

## 1. Project Overview

ClientFlow CRM is a full-stack Customer Relationship Management application.
It manages customers, interactions, deals (sales pipeline), tasks, activities,
attachments, saved views, reports, notifications, search, import/export, and
email sending.

- **Repository:** https://github.com/FranzTryhard/ClientFlow.git
- **Active branch:** `main`
- **Working directory:** `C:\Users\Francis\Documents\antigravity_Projects\CRM`

## 2. Technology Stack

### Backend
- **Language:** Python 3.13
- **Framework:** FastAPI >= 0.165
- **ORM:** SQLAlchemy >= 2.1 (synchronous)
- **Validation:** Pydantic V2 (via FastAPI)
- **Settings:** pydantic-settings
- **Migrations:** Alembic >= 1.20
- **Database driver:** psycopg[binary] >= 3.3 (PostgreSQL)
- **Auth:** python-jose (JWT), passlib[bcrypt]
- **Rate limiting:** slowapi
- **Email validation:** email-validator
- **File uploads:** python-multipart
- **Server:** uvicorn[standard]
- **Package manager:** uv (pyproject.toml / uv.lock)

### Frontend
- **Framework:** Next.js 16.5.0 (App Router, Turbopack)
- **UI:** React 19.3.1
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS 4.3.3
- **Linting:** ESLint 10 + eslint-config-next
- **Fonts:** Geist Sans / Geist Mono (next/font/google) + Inter + JetBrains Mono (Google Fonts via CSS)
- **Icons:** Material Symbols Outlined (Google Fonts)

### Database
- **Engine:** PostgreSQL 18 (live instance `clientflow`)
- **Primary keys:** `BIGINT GENERATED ALWAYS AS IDENTITY`
- **Timestamps:** `TIMESTAMPTZ` (DateTime timezone=True)
- **Money:** `NUMERIC(12, 2)` serialized as string by Pydantic
- **Tests:** SQLite in-memory via FastAPI `get_db` override (`with_variant(Integer, "sqlite")`)

### Dev tooling
- Backend: `uv`, ruff (line-length 100, py313), pytest
- Frontend: npm, ESLint, `next build`

## 3. Folder Structure

```
CRM/
├── backend/
│   ├── app/
│   │   ├── main.py          # App factory, CORS, router registration, /health
│   │   ├── config.py        # pydantic-settings (DATABASE_URL, CORS origins)
│   │   ├── database.py      # Sync engine, SessionLocal, Base, get_db
│   │   ├── models.py        # ORM models
│   │   ├── schemas.py       # Pydantic V2 request/response schemas
│   │   ├── auth.py          # JWT helpers, password hashing
│   │   ├── rate_limit.py    # slowapi limiter
│   │   └── routers/         # 16 routers (see API_REFERENCE.md)
│   ├── alembic/versions/    # 12 migrations (0001..0011)
│   └── tests/               # pytest suites
└── frontend/
    ├── src/app/             # Next.js App Router pages
    ├── src/components/      # Reusable components
    ├── src/lib/api.ts       # Typed fetch client
    └── src/types/           # TypeScript types
```

## 4. Authentication & Authorization

- **Mechanism:** JWT (python-jose), stored in `localStorage` under `cf_token`.
- **Frontend helpers:** `setAuthToken`, `loadAuthToken`, `getAuthToken` in `src/lib/api.ts`.
- **Backend:** `get_current_user` dependency in `app/auth.py`; `CurrentUser` injected into routes.
- **Roles:** `User.role` text column, default `'member'`. No admin gating in UI currently.
- **Password reset:** forgot-password / reset-password with tokens.
- **Email verification:** verify-email / resend-verification.
- **Rate limiting:** slowapi on auth endpoints.
- **Route protection (frontend):** `AuthGuard` component redirects unauthenticated users to `/login`.
- **Logout:** clears token from localStorage (client-side only, no backend endpoint).

## 5. Database Models (summary)

| Model | Table | Key fields |
|---|---|---|
| Customer | customers | id, name, email, phone, company, status, owner_id, deleted_at, created_at, updated_at |
| Interaction | interactions | id, customer_id (FK cascade), interaction_type, occurred_at, notes, created_at |
| Deal | deals | id, customer_id (FK cascade), title, amount (NUMERIC 12,2), stage, expected_close_date, owner_id, deleted_at |
| Task | tasks | id, title, description, status, due_date, owner_id, deleted_at, created_at |
| User | users | id, email (unique), password_hash, name, role, reset_token, email_verified, created_at |
| Activity | activities | id, entity_type, entity_id, action, actor, details, created_at |
| Attachment | attachments | id, entity_type, entity_id, filename, content_type, size_bytes, storage_path, created_at |
| SavedView | saved_views | id, name, entity_type, filters (JSON), sort, created_at |

Soft delete via `deleted_at` + restore endpoints on customers/deals/tasks.

## 6. API Architecture

- Base URL: `http://127.0.0.1:8000` (configurable via `NEXT_PUBLIC_API_BASE_URL`).
- All routes under `/api/v1`.
- Auth via `Authorization: Bearer <token>` header.
- CORS configured for localhost:3000 and 192.168.101.9:3000.
- List endpoints support `limit`/`offset`; customers/deals support search/status/stage filters.
- Money serialized as string.

## 7. Frontend Routes (pages)

See `FRONTEND_STRUCTURE.md` for full detail. Summary: `/`, `/customers`, `/customers/new`, `/customers/[id]`,
`/deals`, `/tasks`, `/reports`, `/activities`, `/attachments`, `/views`, `/calendar`,
`/emails`, `/import`, `/search`, `/login`, `/register`, `/forgot-password`, `/reset-password`.

## 8. Key Conventions

- Backend synchronous, simple layers (no service/repository split).
- Alembic migration for every schema change.
- Validation in Pydantic schemas, not only UI.
- Typed helpers in `src/lib/api.ts`, shared types in `src/types/`.
- Tests use in-memory SQLite override; keep column types SQLite-compatible.
- Frontend list calls use `limit=100` to match backend `le=100` cap.
- Money as string across the wire.

## 9. Known Limitations

- No admin role gating in UI.
- No backend logout endpoint (client-side token clear only).
- Some features are placeholders (calendar, emails UI, import UI).
- README may lag behind implementation.
- Dark mode removed; light mode only.
