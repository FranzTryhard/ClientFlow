# ClientFlow CRM — API Reference

Base URL: `http://127.0.0.1:8000`
All routes prefixed with `/api/v1`. Auth via `Authorization: Bearer <jwt>`.

## Auth (`/api/v1/auth`)
- POST `/register` — create user (email, password, name) → token
- POST `/login` — credentials → token
- GET `/me` — current user
- POST `/forgot-password` — request reset
- POST `/reset-password` — apply reset
- GET `/verify-email` — verify email token
- POST `/resend-verification` — resend verification

## Customers (`/api/v1/customers`)
- GET `` — list (limit, offset, search, status)
- POST `` — create
- GET `/{id}` — get
- PATCH `/{id}` — update
- DELETE `/{id}` — soft delete
- POST `/{id}/restore` — restore
- GET `/export` — export
- POST `/import` — import

## Interactions (`/api/v1/customers/{customer_id}/interactions`)
- GET `` — list (type filter)
- POST `` — create
- DELETE `/{interaction_id}` — delete

## Deals (`/api/v1/deals`)
- GET `` — list (customer_id, stage, search, limit, offset)
- POST `` — create
- GET `/{id}` — get
- PATCH `/{id}` — update
- DELETE `/{id}` — soft delete
- POST `/{id}/restore` — restore
- GET `/export`, POST `/import`

## Tasks (`/api/v1/tasks`)
- GET `` — list
- POST `` — create
- GET `/{id}` — get
- PATCH `/{id}` — update
- DELETE `/{id}` — soft delete
- POST `/{id}/restore` — restore
- GET `/export`, POST `/import`

## Activities (`/api/v1/activities`)
- GET `` — list (limit)

## Attachments (`/api/v1/attachments`)
- GET `?entity_type=&entity_id=` — list
- GET `/{id}/download` — download
- DELETE `/{id}` — delete

## Views (`/api/v1/views`)
- GET `` — list
- GET `/{id}` — get
- DELETE `/{id}` — delete

## Dashboard (`/api/v1/dashboard`)
- GET `/summary` — counts/summary

## Reports (`/api/v1/reports`)
- GET `/pipeline`, `/conversion`, `/revenue-by-month`, `/tasks`, `/customers`

## Search (`/api/v1/search`)
- GET `?q=` — search

## Notifications (`/api/v1/notifications`)
- GET `` — list

## Emails (`/api/v1/emails`)
- POST `/send` — send email

## Imports (`/api/v1/imports`)
- POST `/customers` — import customers

## General
- GET `/health` — liveness

## Data Conventions
- Money (amount) serialized as string (NUMERIC 12,2).
- Soft-deleted records have `deleted_at` timestamp; restore clears it.
- List responses: `{ items: [...], total: number }` typically.
- Errors: `{ detail: string | array }`.
- Validation errors return 422 with `detail` array of `{ msg }`.
- Auth errors 401; not found 404.

## Frontend Integration (`src/lib/api.ts`)
- `request<T>(path, init)` central fetch with auth header injection.
- Mutations auto-dispatch `crm:toast` event for themed toast.
- `loadAuthToken()` called on module init from localStorage.
- Types in `src/types/*.ts`.
