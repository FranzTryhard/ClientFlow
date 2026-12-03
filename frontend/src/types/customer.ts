export type CustomerStatus = "lead" | "active" | "inactive";

export interface Customer {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  status: CustomerStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerCreate {
  name: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  status: CustomerStatus;
  notes?: string | null;
}

export interface CustomerUpdate {
  name?: string;
  email?: string;
  phone?: string | null;
  company?: string | null;
  status?: CustomerStatus;
  notes?: string | null;
}

export interface CustomerListResponse {
  items: Customer[];
  total: number;
  limit: intOrNumber;
  offset: number;
}

type intOrNumber = number;
