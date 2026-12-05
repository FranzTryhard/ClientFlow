import Link from "next/link";

export default function HomePage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
        <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
          Milestone 3 · Customers, Interactions & Deals Pipeline
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">
          Welcome to ClientFlow
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          An incremental CRM built with a Next.js App Router frontend and a
          FastAPI backend backed by synchronous SQLAlchemy, Alembic migrations,
          and PostgreSQL 18.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/customers"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-blue-700"
          >
            Open Customers
          </Link>
          <Link
            href="/deals"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Sales Pipeline
          </Link>
          <Link
            href="/customers/new"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Create Customer
          </Link>
          <a
            href={`${apiUrl}/docs`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            FastAPI Swagger Docs
          </a>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            1. Next.js + TypeScript
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            App Router pages and typed fetch helpers in{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
              src/lib/api.ts
            </code>
            .
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            2. FastAPI + Pydantic
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Validated REST CRUD endpoints under{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
              /api/v1/customers
            </code>
            .
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            3. SQLAlchemy + Alembic
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Synchronous ORM sessions and versioned PostgreSQL migrations.
          </p>
        </div>
      </section>
    </div>
  );
}
