"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CustomerForm } from "@/components/CustomerForm";
import { createCustomer } from "@/lib/api";
import type { CustomerCreate } from "@/types/customer";

export default function NewCustomerPage() {
  const router = useRouter();

  async function handleCreate(payload: CustomerCreate) {
    await createCustomer(payload);
    router.push("/customers");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            New Customer
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Add a customer record through FastAPI into PostgreSQL.
          </p>
        </div>
        <Link
          href="/customers"
          className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:text-slate-100"
        >
          ← Back to Customers
        </Link>
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <CustomerForm
          submitLabel="Create Customer"
          onSubmit={handleCreate}
          onCancel={() => router.push("/customers")}
        />
      </section>
    </div>
  );
}
