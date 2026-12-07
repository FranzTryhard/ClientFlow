# ClientFlow CRM — Frontend Structure

## 1. Framework & Tooling

- Next.js 16.5.0 App Router (Turbopack)
- React 19.3.1, TypeScript 5
- Tailwind CSS 4.3.3
- ESLint 10

## 2. Folder Structure

```
frontend/src/
├── app/                    # App Router pages
│   ├── layout.tsx          # Root layout: header, nav, providers
│   ├── page.tsx            # Overview dashboard
│   ├── error.tsx / not-found.tsx
│   ├── customers/          # list, new, [id]
│   ├── deals/page.tsx
│   ├── tasks/page.tsx
│   ├── reports/page.tsx
│   ├── activities/page.tsx
│   ├── attachments/page.tsx
│   ├── views/page.tsx
│   ├── calendar/page.tsx
│   ├── emails/page.tsx
│   ├── import/page.tsx
│   ├── search/page.tsx
│   ├── login, register, forgot-password, reset-password
├── components/             # Reusable components (see list)
├── lib/api.ts              # Typed fetch client
└── types/                  # TS types per entity
```

## 3. Root Layout (`src/app/layout.tsx`)

- Providers: `ConfirmDialogProvider` → `ToasterProvider` → `AuthGuard`.
- Header: logo, primary nav (Overview, Customers, Deals, Tasks, Reports), "More" dropdown
  (Activity, Attachments, Views, Calendar, Email, Import), GlobalSearch, NotificationBell,
  LogoutButton, "New Customer" button.
- Max width `max-w-7xl`, centered.

## 4. Pages & Routes

| Route | File | Status |
|---|---|---|
| `/` | `app/page.tsx` | Dashboard (DashboardView) |
| `/customers` | `app/customers/page.tsx` | CustomerWorkspace |
| `/customers/new` | `app/customers/new/page.tsx` | CustomerForm |
| `/customers/[id]` | `app/customers/[id]/page.tsx` | CustomerDetailView |
| `/deals` | `app/deals/page.tsx` | DealsPipeline |
| `/tasks` | `app/tasks/page.tsx` | TasksBoard |
| `/reports` | `app/reports/page.tsx` | Reports |
| `/activities` | `app/activities/page.tsx` | Activities list |
| `/attachments` | `app/attachments/page.tsx` | Attachments |
| `/views` | `app/views/page.tsx` | Saved views |
| `/calendar` | `app/calendar/page.tsx` | Calendar (placeholder-ish) |
| `/emails` | `app/emails/page.tsx` | Email send |
| `/import` | `app/import/page.tsx` | Import |
| `/search` | `app/search/page.tsx` | Search results |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | auth pages | Auth flows |

## 5. Reusable Components

- `AuthGuard` — redirects unauthenticated to /login
- `ConfirmDialog` / `ConfirmDialogProvider` / `useConfirm` — themed modal confirm
- `Toaster` / `ToasterProvider` / `useToast` — themed toast notifications
- `LogoutButton` — conditional logout with confirm
- `CustomerForm`, `CustomerWorkspace`, `CustomerDetailView`
- `DealForm`, `DealsPipeline`
- `TasksBoard`, `DashboardView`
- `GlobalSearch`, `CommandPalette`, `HelpModal`, `NotificationBell`
- `ThemeToggle` (unused now)

## 6. Styling System

- Tailwind CSS 4 with design tokens in `globals.css`:
  - Light: `--color-light-*` (surface, on-surface, primary #2563EB, etc.)
  - Dark: `--color-dark-*` (defined but unused since dark mode removed)
- Body font: Geist Sans / Inter / system-ui
- Material Symbols Outlined icon font
- Cards: rounded-xl, border, shadow-xs
- Buttons: rounded-lg, blue-600 primary, slate for secondary

## 7. Data Fetching

- All via `src/lib/api.ts` typed helpers using `fetch`.
- Auth token injected from localStorage.
- Mutations auto-dispatch `crm:toast` event → Toaster shows themed popup.
- Loading/empty/error states handled per component.

## 8. UI/UX Notes & Limitations

- Light mode only (dark mode removed).
- Some pages are basic placeholders (calendar, emails, import).
- No skeleton loaders; simple "Loading..." text.
- Forms use native HTML inputs styled with Tailwind.
- Responsive: Tailwind breakpoints; nav hidden on small screens (no mobile menu).
- Accessibility: basic ARIA on tabs; could improve focus management, labels.
- Inconsistent hover states fixed recently (dark:hover variants added).
