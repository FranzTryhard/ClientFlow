import type { Metadata } from "next";
import { DealsPipeline } from "@/components/DealsPipeline";

export const metadata: Metadata = {
  title: "Deals Pipeline",
};

export default function DealsPage() {
  return <DealsPipeline />;
}
