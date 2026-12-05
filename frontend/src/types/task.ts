export type TaskStatus = "pending" | "done";

export interface TaskCustomerSummary {
  id: number;
  name: string;
  email: string;
  company: string | null;
}

export interface TaskDealSummary {
  id: number;
  title: string;
  stage: string;
}

export interface Task {
  id: number;
  title: string;
  description: string | null;
  due_date: string | null;
  status: TaskStatus;
  customer_id: number | null;
  deal_id: number | null;
  created_at: string;
  updated_at: string;
  customer: TaskCustomerSummary | null;
  deal: TaskDealSummary | null;
}

export interface TaskCreate {
  title: string;
  description?: string | null;
  due_date?: string | null;
  status?: TaskStatus;
  customer_id?: number | null;
  deal_id?: number | null;
}

export interface TaskUpdate {
  title?: string;
  description?: string | null;
  due_date?: string | null;
  status?: TaskStatus;
  customer_id?: number | null;
  deal_id?: number | null;
}

export interface TaskListResponse {
  items: Task[];
  total: number;
  limit: number;
  offset: number;
}