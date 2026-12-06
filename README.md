# ClientFlow CRM

Full-stack CRM: FastAPI backend + Next.js frontend.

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