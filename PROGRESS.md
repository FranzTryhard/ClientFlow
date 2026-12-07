# ClientFlow Development Progress

**Last Updated:** 2026-12-07
**Active Branch:** `main`  
**Remote Repository:** `https://github.com/FranzTryhard/ClientFlow.git`

---

## 1. Completed Tasks

### Milestone 1 — Customer Core (Completed, Merged, Pushed to `origin/main`)
- Initialized Python `3.13.3` backend environment (`CRM/backend/.venv`) with `uv` (`pyproject.toml`, `uv.lock`).
- Configured FastAPI (`app/main.py`), `pydantic-settings` (`app/config.py`), synchronous SQLAlchemy (`app/database.py`), and `Customer` ORM model (`app/models.py`).
- Created Alembic migration `0001_create_customers` and applied it to live PostgreSQL `clientflow`.
- Built `/api/v1/customers` CRUD endpoints (`app/routers/customers.py`), Pydantic V2 schemas (`app/schemas.py`), and tests (`tests/test_customers.py`).
- Scaffolded Next.js `16.5.0` App Router + TypeScript + Tailwind CSS frontend (`CRM/frontend`) with `/`, `/customers`, and `/customers/new`.
- Committed as `a9a769c`, tagged locally as `v0.1.0-milestone-1`, and pushed `main` to GitHub.

### Milestone 2 — Customer Detail Page & Interactions Log (Completed, Merged to local `main`)
- Added `Interaction` ORM model (`customer_id` FK with `ON DELETE CASCADE`, `interaction_type` `CHECK` constraint, `ix_interactions_customer_id`, `ix_interactions_occurred_at`) and `Customer.interactions` relationship.
- Created Alembic migration `0002_create_interactions` and applied it to live PostgreSQL `clientflow`.
- Implemented `/api/v1/customers/{customer_id}/interactions` endpoints (`app/routers/interactions.py`) and `tests/test_interactions.py`.
- Built `/customers/[id]` dynamic page wrapped in `<Suspense>` (`src/app/customers/[id]/page.tsx`) and `CustomerDetailView.tsx` with profile edit/delete, log interaction form, and filterable activity timeline.
- Merged `milestone-2-interactions` (`c357233`) into local `main` at `91d17bf` and tagged locally as `v0.2.0-milestone-2`.

### Milestone 3 — Deals / Sales Pipeline (Implemented on `milestone-3-deals`, Uncommitted)
- Created branch `milestone-3-deals` from `main` (`91d17bf`).
- Added `Deal` ORM model (`NUMERIC(12, 2)` amount, `stage` `CHECK` constraint, `DATE` expected close date, `customer_id` FK `ON DELETE CASCADE`, indexes) and `Customer.deals` relationship in `backend/app/models.py`.
- Created Alembic migration `backend/alembic/versions/0003_create_deals_table.py`.
- Added Pydantic schemas (`DealStage`, `DealCustomerSummary`, `DealCreate`, `DealUpdate`, `DealRead`, `DealListResponse`) and `/api/v1/deals` CRUD router (`backend/app/routers/deals.py`) with `joinedload(Deal.customer)` eager loading.
- Added integration tests in `backend/tests/test_deals.py`.
- Verified backend checks: `ruff check` passed (`All checks passed!`) and `pytest -v` passed **10/10** tests (`test_customers.py`, `test_interactions.py`, `test_deals.py` using the in-memory SQLite override).
- Built frontend Deals Pipeline UI (`/deals`, `DealsPipeline.tsx`, `DealForm.tsx`, `types/deal.ts`, `lib/api.ts` deal helpers), embedded linked customer deals inside `CustomerDetailView.tsx`, and added `Deals` navigation in `layout.tsx` and `page.tsx`.
- Verified frontend checks: `npx tsc --noEmit` and `npm run lint` passed with exit code `0`.

---

## 2. Modified & Created Files (Uncommitted on `milestone-3-deals`)

### Modified Files
- `CRM/backend/app/main.py` — Mounted `deals_router`.
- `CRM/backend/app/models.py` — Added `Deal` model and `Customer.deals` relationship.
- `CRM/backend/app/schemas.py` — Added `DealStage`, `DealCustomerSummary`, `DealCreate`, `DealUpdate`, `DealRead`, and `DealListResponse`.
- `CRM/frontend/src/app/layout.tsx` — Added `Deals` link (`/deals`) to top navigation.
- `CRM/frontend/src/app/page.tsx` — Updated overview badge and added `Sales Pipeline` action link.
- `CRM/frontend/src/components/CustomerDetailView.tsx` — Added customer-linked Deals section with `+ New Deal`, stage selector, and delete action.
- `CRM/frontend/src/lib/api.ts` — Added `listDeals`, `createDeal`, `updateDeal`, and `deleteDeal`.

### New Files (Untracked)
- `CRM/backend/alembic/versions/0003_create_deals_table.py`
- `CRM/backend/app/routers/deals.py`
- `CRM/backend/tests/test_deals.py`
- `CRM/frontend/src/app/deals/page.tsx`
- `CRM/frontend/src/components/DealForm.tsx`
- `CRM/frontend/src/components/DealsPipeline.tsx`
- `CRM/frontend/src/types/deal.ts`
- `CRM/PROGRESS.md` *(this progress report)*

---

## 3. Unfinished Tasks

1. **Apply migration `0003_create_deals` to live PostgreSQL:** Live database `clientflow` is still at `0002_create_interactions`.
2. **Run Next.js production build (`npm run build`):** Verify `/deals` and updated `/customers/[id]` build cleanly for production.
3. **End-to-end manual verification:** Start FastAPI (`:8000`) and Next.js (`:3000`) and test creating/moving/deleting deals on `/deals` and `/customers/[id]`.
4. **Commit, merge, tag, and push to GitHub:**
   - Commit Milestone 3 changes on `milestone-3-deals`.
   - Merge `milestone-3-deals` into `main` and tag `v0.3.0-milestone-3`.
   - Push `main` and milestone tags (`v0.1.0-milestone-1`, `v0.2.0-milestone-2`, `v0.3.0-milestone-3`) to `origin` (`origin/main` is currently still at Milestone 1 commit `a9a769c`).

---

## 4. Current Errors & Environment Constraints

- **No active code, lint, type, or unit-test errors:** `ruff check`, `pytest` (10/10), `tsc --noEmit`, and `eslint` all passed on the current code.
- **Unsandboxed execution denied during final verification:**
  - `alembic upgrade head` (needs host loopback access to PostgreSQL on `127.0.0.1:5432`) was denied outside the sandbox.
  - `npm run build` fails inside the Windows sandbox (`Access is denied (os error 5)` during Turbopack SWC path canonicalization) and was denied outside the sandbox.
- **Non-interactive `git push` blocked:** `git push` requires interactive GitHub sign-in (`fatal: could not read Username for 'https://github.com': terminal prompts disabled`) and must be run in your terminal.
- **Non-blocking warnings observed:**
  - `pytest` warning: `StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated; install httpx2 instead.`
  - Sandbox `uv` venv warning: `Failed to find real location of ...\Python313\python.exe` (commands still run and exit `0`).
  - `next build` (earlier Milestone 2 run) warned about an unrelated `package-lock.json` in `C:\Users\Francis`.

---

## 5. Architectural Decisions

- **Incremental Milestone Approach:** Keep backend synchronous and simple (no async DB, no repository/service abstractions, no auth/RBAC/RLS yet) until needed.
- **Backend Stack:** Python `3.13` (`uv` `.venv`), FastAPI, Pydantic V2, synchronous SQLAlchemy (`psycopg` v3), and Alembic.
- **PostgreSQL Schema Rules:**
  - `BIGINT GENERATED ALWAYS AS IDENTITY` primary keys (with `.with_variant(Integer, "sqlite")` solely for in-memory SQLite tests).
  - `TIMESTAMPTZ` for timestamps, `DATE` for `expected_close_date`, `NUMERIC(12, 2)` for currency amounts, and `TEXT` + `CHECK` constraints for statuses/stages.
  - Explicit manual indexes on all foreign keys (`ix_interactions_customer_id`, `ix_deals_customer_id`) and filter/sort columns (`status`, `created_at`, `occurred_at`, `stage`), with `ON DELETE CASCADE`.
- **API & Query Design:** Versioned `/api/v1/...` REST routes, shared `get_customer_or_404` helper, and `joinedload(Deal.customer)` on deal queries to avoid N+1 queries.
- **Frontend Design:** Separate Next.js `16.5` App Router + TypeScript app communicating with FastAPI over HTTP/JSON (`CORSMiddleware` allow-listing `:3000`); dynamic `/customers/[id]` wrapped in `<Suspense>` for Next.js Cache Components compatibility.
- **Git Workflow:** Branch per milestone (`milestone-2-interactions`, `milestone-3-deals`), `--no-ff` merges into `main`, and annotated tags (`v0.1.0-milestone-1`, `v0.2.0-milestone-2`, ...).

---

## 6. Exact Next Steps

Run these commands in your PowerShell terminal:

```powershell
# 1. Apply Alembic migration 0003 to PostgreSQL
cd c:\Users\Francis\Documents\antigravity_Projects\CRM\backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m alembic current

# 2. Verify Next.js production build
cd c:\Users\Francis\Documents\antigravity_Projects\CRM\frontend
npm run build
```

Then start both servers to test end-to-end:

```powershell
# Terminal 1 (Backend)
cd c:\Users\Francis\Documents\antigravity_Projects\CRM\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# Terminal 2 (Frontend)
cd c:\Users\Francis\Documents\antigravity_Projects\CRM\frontend
npm run dev
```

After verifying `/deals` and `/customers/[id]` in the browser, commit, merge, tag, and push Milestone 2 & 3 to GitHub:

```powershell
cd c:\Users\Francis\Documents\antigravity_Projects\CRM
git add -A
git commit -m "feat: add deals pipeline and customer deals view (Milestone 3)"
git checkout main
git merge --no-ff milestone-3-deals -m "Merge milestone-3-deals: sales deals pipeline"
git tag -a "v0.3.0-milestone-3" -m "Milestone 3: Sales deals pipeline"
git push origin main --follow-tags
```


---

## Recent Work (2026-12-06 / 2026-12-07)

- Repaired auth migration chain (users table + owner_id on customers/deals/tasks); idempotent indexes.
- Added CORS origin for http://192.168.101.9:3000.
- Created migration 0009_create_activities (activities table).
- Created migration 0010_create_saved_views (saved_views table).
- Created migration 0011_create_attachments (attachments table).
- Fixed revenue-by-month report (grouping moved to Python).
- Frontend list calls use limit=100 to match backend le=100 cap.
- Deals "New deal" modal fetches customers fresh with loading/retry.
- Top nav declutter (More dropdown, max-w-7xl); Deals pipeline ported from Stitch design.
- Auth token loaded from localStorage on module init.
- Dark mode removed; light mode only.
- Auth guard redirects unauthenticated users to /login.
- Themed confirm dialogs (logout, delete customer/deal/interaction, add customer, task delete).
- Logout button only shows when logged in.
- Toast notifications auto-show on all CRUD mutations.
- All secondary endpoints verified 200.
- Generated handoff docs: PROJECT_CONTEXT.md, FRONTEND_STRUCTURE.md, API_REFERENCE.md, REDESIGN_GUIDELINES.md.
- Updated README.md.
