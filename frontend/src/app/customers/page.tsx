import type { Metadata } from "next";
import { CustomerWorkspace } from "@/components/CustomerWorkspace";

export const metadata: Metadata = {
  title: "Customers",
};

export default function CustomersPage() {
  return <CustomerWorkspace />;
}
