# ClientFlow CRM — Project Working Guide

This file is the durable handoff for AI agents working in this repository. Read it
before changing code, together with `PROGRESS.md` (human-maintained progress log)
when it exists.

## Working agreement (user preference)

1. Inspect before changing anything: read handoff docs, project structure, relevant
   source files, Git status, and the existing architecture.
2. Do not rebuild existing features or overwrite working implementations.
3. Do not assume missing functionality — verify it in the code.
4. Explain the proposed change and why it is needed **before** implementing.
5. Work in small, manageable steps.
6. After each change, explain what it does and how to test it.
7. Wait for the user's confirmation before implementing, unless they explicitly say
   to proceed.
8. The goal is for the user to understand the development process, not just receive
   generated code. Prefer teaching the reasoning behind changes.

## Project map

```
CRM/
├── backend/                 FastAPI + Python 3.13 + PostgreSQL
│   ├── app/
│   │   ├── main.py          App factory, CORS, router registration, /health
│   │   ├── config.py        pydantic-settings (DATABASE_URL, CORS origins)
│   │   ├── database.py      Sync engine, SessionLocal, Base, get_db dependency
│   │   ├── models.py        Customer, Interaction, Deal ORM models
│   │   ├── schemas.py       Pydantic V2 request/response schemas
│   │   └── routers/         customers.py, interactions.py, deals.py
│   ├── alembic/versions/    0001 customers, 0002 interactions, 0003 deals
│   └── tests/               pytest suites (in-memory SQLite override)
└── frontend/                Next.js 16 App Router + React 19 + Tailwind 4
    ├── src/app/             /, /customers, /customers/new, /customers/[id], /deals
    ├── src/components/      CustomerForm, CustomerWorkspace, CustomerDetailView,
    │                        DealForm, DealsPipeline
    ├── src/lib/api.ts       Typed fetch client for the FastAPI backend
    └── src/types/           customer.ts, interaction.ts, deal.ts
```

## Stack

- Backend: FastAPI, Pydantic V2, synchronous SQLAlchemy 2, Alembic, psycopg 3,
  PostgreSQL 18, Python 3.13 (managed with `uv`).
- Frontend: Next.js 16.5 App Router, React 19, TypeScript, Tailwind CSS 4.
- Tests: pytest + FastAPI `TestClient`, SQLite in-memory with `get_db` override.
- Money is `NUMERIC(12, 2)` in PostgreSQL and serialized as a string by Pydantic.
- API is versioned under `/api/v1`.

## Commands (Windows PowerShell)

Backend (run from `backend/`):

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m ruff check .
```

Frontend (run from `frontend/`):

```powershell
npm run dev
npm run lint
npm run build
```

Swagger docs: `http://127.0.0.1:8000/docs`

## API surface

- `GET/POST /api/v1/customers`
- `GET/PATCH/DELETE /api/v1/customers/{id}`
- `GET/POST /api/v1/customers/{id}/interactions`
- `DELETE /api/v1/customers/{id}/interactions/{interaction_id}`
- `GET/POST /api/v1/deals`
- `GET/PATCH/DELETE /api/v1/deals/{id}`

List endpoints support `limit`/`offset`; customers also support `search` and
`status`; deals also support `customer_id`, `stage`, and `search`.

## Current state

- Milestone 1 (customer core), Milestone 2 (interactions), and Milestone 3 (deals
  pipeline + customer deal integration) are implemented.
- Verified green: 10 backend tests, frontend ESLint, and `next build`.
- `README.md` may lag behind the implementation; update it when relevant.
- Check `PROGRESS.md` and `git status` before starting work — the tree may contain
  user-authored changes that must not be overwritten.

## Conventions

- Branch per milestone; use `feat:`-style commit messages.
- Keep the backend synchronous and simple until a real need justifies more layers.
- Add an Alembic migration for every schema change; never rely on `create_all`
  outside tests.
- Validate user input in Pydantic schemas, not only in the UI.
- Use typed helpers in `src/lib/api.ts` and shared types in `src/types/`.
- Use `BIGINT GENERATED ALWAYS AS IDENTITY` for PostgreSQL primary keys and
  `TIMESTAMPTZ` for timestamps.
- Tests use the in-memory SQLite override; keep model column types
  SQLite-compatible (the `with_variant(Integer, "sqlite")` pattern).
