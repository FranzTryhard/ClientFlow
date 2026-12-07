"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ConfirmDialog";
import { CustomerForm } from "@/components/CustomerForm";
import {
  BUTTON_SECONDARY_CLASS,
  Card,
  PageHeader,
} from "@/components/ui/Primitives";
import { createCustomer } from "@/lib/api";
import type { CustomerCreate } from "@/types/customer";

export default function NewCustomerPage() {
  const router = useRouter();
  const confirmDialog = useConfirm();

  async function handleCreate(payload: CustomerCreate) {
    const ok = await confirmDialog.confirm({
      title: "Add customer",
      message: `Add "${payload.name}" as a new customer?`,
      confirmLabel: "Add customer",
    });
    if (!ok) return;
    await createCustomer(payload);
    router.push("/customers");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="New Customer"
        description="Create a new customer contact and company record."
        actions={
          <Link href="/customers" className={BUTTON_SECONDARY_CLASS}>
            Back to Customers
          </Link>
        }
      />

      <Card className="p-6">
        <CustomerForm
          submitLabel="Create Customer"
          onSubmit={handleCreate}
          onCancel={() => router.push("/customers")}
        />
      </Card>
    </div>
  );
}
