import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CustomerDetailView } from "@/components/CustomerDetailView";

export const metadata: Metadata = {
  title: "Customer Detail",
};

async function CustomerDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const customerId = Number(id);

  if (!Number.isInteger(customerId) || customerId <= 0) {
    notFound();
  }

  return <CustomerDetailView customerId={customerId} />;
}

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading customer profile...
        </div>
      }
    >
      <CustomerDetailLoader params={params} />
    </Suspense>
  );
}
