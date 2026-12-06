export type DealStage =
  | "qualified"
  | "proposal"
  | "negotiation"
  | "won"
  | "lost";

export interface DealCustomerSummary {
  id: number;
  name: string;
  email: string;
  company: string | null;
}

export interface Deal {
  id: number;
  customer_id: number;
  title: string;
  amount: string;
  stage: DealStage;
  expected_close_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  customer: DealCustomerSummary;
}

export interface DealCreate {
  customer_id: number;
  title: string;
  amount: string;
  stage: DealStage;
  expected_close_date?: string | null;
  notes?: string | null;
}

export interface DealUpdate {
  customer_id?: number;
  title?: string;
  amount?: string;
  stage?: DealStage;
  expected_close_date?: string | null;
  notes?: string | null;
}

export interface DealListResponse {
  items: Deal[];
  total: number;
  limit: number;
  offset: number;
}

export const DEAL_STAGES: Array<{
  value: DealStage;
  label: string;
  badgeClass: string;
  columnBorderClass: string;
}> = [
  {
    value: "qualified",
    label: "Qualified",
    badgeClass: "bg-slate-100 text-slate-700 dark:text-slate-300 ring-slate-500/20",
    columnBorderClass: "border-t-slate-400",
  },
  {
    value: "proposal",
    label: "Proposal",
    badgeClass: "bg-blue-50 text-blue-700 ring-blue-600/20",
    columnBorderClass: "border-t-blue-500",
  },
  {
    value: "negotiation",
    label: "Negotiation",
    badgeClass: "bg-amber-50 text-amber-700 ring-amber-600/20",
    columnBorderClass: "border-t-amber-500",
  },
  {
    value: "won",
    label: "Won",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    columnBorderClass: "border-t-emerald-500",
  },
  {
    value: "lost",
    label: "Lost",
    badgeClass: "bg-rose-50 text-rose-700 ring-rose-600/20",
    columnBorderClass: "border-t-rose-400",
  },
];

export function formatCurrency(amount: string | number): string {
  const numeric = typeof amount === "number" ? amount : Number(amount);
  if (Number.isNaN(numeric)) return "$0.00";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}
