# ClientFlow CRM

Full-stack CRM: FastAPI backend + Next.js frontend.

## Stack

- **Backend:** Python 3.13, FastAPI, SQLAlchemy 2 (sync), Alembic, PostgreSQL 18, Pydantic V2, JWT auth.
- **Frontend:** Next.js 16.5 (App Router), React 19, TypeScript, Tailwind CSS 4.
- **Package managers:** `uv` (backend), `npm` (frontend).

## Backend

```powershell
cd backend
uv sync --all-groups
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m ruff check .
```

API docs: http://127.0.0.1:8000/docs

## Frontend

```powershell
cd frontend
npm install
npm run dev
npm run lint
npm run build
```

Frontend: http://localhost:3000

## Environment

Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS`, `ACCESS_TOKEN_EXPIRE_MINUTES`.

Frontend env: `frontend/.env.local` with `NEXT_PUBLIC_API_BASE_URL` (default `http://127.0.0.1:8000`).

## Features

Customers, interactions, deals (sales pipeline), tasks, activities, attachments,
saved views, dashboard, reports, search, notifications, import/export, email send,
auth (register/login/password reset/email verification), soft delete + restore.

## Documentation

- `AGENTS.md` — project working guide.
- `PROJECT_CONTEXT.md`, `FRONTEND_STRUCTURE.md`, `API_REFERENCE.md`, `REDESIGN_GUIDELINES.md` — handoff docs.
- `PROGRESS.md` — progress log.
