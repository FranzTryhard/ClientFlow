# ClientFlow CRM (Milestone 1)

Incremental CRM built with:
- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Backend:** FastAPI + Python 3.13 + Pydantic V2
- **Database:** PostgreSQL 18 + Synchronous SQLAlchemy + Alembic

## Setup & Running Locally

### 1. Create the PostgreSQL Database
Create a database named `clientflow` in PostgreSQL 18 (using `pgAdmin 4` or `psql`):

```sql
CREATE DATABASE clientflow;
```

### 2. Configure & Start the Backend (`CRM/backend`)
Update `backend/.env` with your PostgreSQL password:

```env
DATABASE_URL="postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/clientflow"
```

Run the Alembic migration and start FastAPI:

```powershell
cd CRM\backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Interactive Swagger docs: `http://127.0.0.1:8000/docs`

### 3. Start the Frontend (`CRM/frontend`)

```powershell
cd CRM\frontend
npm run dev
```

Open `http://localhost:3000`.
