# ClientFlow CRM — Redesign Guidelines

## 1. Must Preserve (Do Not Change)

- **API contracts:** all endpoints, paths, methods, request/response shapes in `API_REFERENCE.md`.
- **Database structure:** tables, columns, relationships, soft-delete via `deleted_at`.
- **Backend business logic:** CRUD, restore, import/export, reports aggregation.
- **Authentication:** JWT flow, token storage key `cf_token`, `Authorization: Bearer` header.
- **Validation rules:** Pydantic schemas (required fields, types, enums like DealStage/CustomerStatus).
- **Existing workflows:** create customer → log interaction → create deal → move stages → reports.
- **Soft delete + restore** behavior.

## 2. Frontend Can Be Redesigned

- Visual theme, colors, typography, spacing, layout.
- Component composition and page structure.
- Form UX, tables, cards, modals, navigation.
- Responsive behavior and mobile menu.
- Loading/empty/error state presentation.
- Accessibility (ARIA, focus, keyboard).
- Toast and confirm dialog styling (keep the themed behavior).

## 3. Constraints

- Keep using the existing API client (`src/lib/api.ts`) or equivalent that:
  - Injects `Authorization: Bearer <token>` from localStorage `cf_token`.
  - Calls endpoints under `/api/v1`.
  - Handles 401 (redirect to /login).
- Keep route paths (`/customers`, `/deals`, etc.) or update links consistently.
- Keep `limit=100` on list calls (backend cap `le=100`).
- Treat money amounts as strings; do not coerce to number without formatting.
- Preserve soft-delete restore flows.
- Do not remove `AuthGuard` protection.
- Do not reintroduce dark mode unless explicitly requested (removed by user preference).

## 4. Components to Reuse

- `ConfirmDialog` / `useConfirm` — themed modal confirm (keep pattern).
- `Toaster` / `useToast` — themed toast (keep auto-toast on mutations).
- `AuthGuard` — route protection.
- `LogoutButton` — conditional logout.
- `GlobalSearch`, `CommandPalette` — search UX.
- `CustomerForm`, `DealForm` — validation logic (can restyle).
- `lib/api.ts` — all typed helpers.

## 5. Components That May Need Restructuring

- `CustomerWorkspace` — inline form removed; now links to `/customers/new`. Keep this.
- `DealsPipeline` — kanban + table views; can be redesigned visually.
- `TasksBoard` — simple list; could become kanban.
- `DashboardView` — cards/metrics; redesign freely.
- Navigation — no mobile menu currently; add hamburger for small screens.

## 6. Accessibility & Responsiveness Improvements

- Add mobile navigation (hamburger) — currently nav hidden on small screens.
- Improve focus management in modals/dialogs.
- Add skip-to-content link.
- Ensure color contrast (light mode only).
- Form labels and error messages association.
- Keyboard navigation for dropdowns (More menu).

## 7. Technical Limitations

- Backend is synchronous; no WebSocket/real-time updates.
- No backend logout endpoint (client clears token).
- No admin role gating in UI.
- File uploads stored via `storage_path` (backend handles).
- Tests use SQLite override; frontend must not assume DB-specific behavior.
- `react` 19 + Next 16; ensure compatibility of any new deps.
- No dark mode; do not add `dark:` variants unless restoring theme.

## 8. Incomplete/Placeholder Features

- `/calendar` — basic.
- `/emails` — send only (no inbox/list).
- `/import` — basic.
- `/search` — basic results.
- `/attachments` — list/download/delete (upload exists in API).
- Reports — functional but basic charts.

Redesign these with care; backend endpoints exist but UI is minimal.
