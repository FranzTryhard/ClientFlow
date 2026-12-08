import type {
  Customer,
  CustomerCreate,
  CustomerListResponse,
  CustomerStatus,
  CustomerUpdate,
} from "@/types/customer";
import type {
  Deal,
  DealCreate,
  DealListResponse,
  DealStage,
  DealUpdate,
} from "@/types/deal";
import type {
  Interaction,
  InteractionCreate,
  InteractionListResponse,
  InteractionType,
} from "@/types/interaction";
import type {
  Task,
  TaskCreate,
  TaskListResponse,
  TaskStatus,
  TaskUpdate,
} from "@/types/task";
import type { DashboardSummary } from "@/types/dashboard";
import type { SavedView } from "@/types/view";
import type { Attachment } from "@/types/attachment";
import type { ActivityListResponse } from "@/types/activity";
import type { User } from "@/types/user";
import type { ConversionReport, CustomersReport, PipelineReport, RevenueByMonthReport, TasksReport } from "@/types/report";
import type { SearchResults } from "@/types/search";

let authToken: string | null = null;
export function setAuthToken(token: string | null) {
  authToken = token;
  if (typeof window !== "undefined") {
    if (token) localStorage.setItem("cf_token", token);
    else localStorage.removeItem("cf_token");
    window.dispatchEvent(new Event("cf:auth"));
  }
}
export function loadAuthToken() {
  if (typeof window === "undefined") return null;
  authToken = localStorage.getItem("cf_token");
  return authToken;
}
export function getAuthToken() { return authToken; }

if (typeof window !== "undefined") {
  loadAuthToken();
}

function resolveApiBaseUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/$/, "");
  if (!configured) return "";
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configured)) {
    return "";
  }
  return configured;
}

const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export type RequestOptions = RequestInit & { successMessage?: string };

export async function request<T>(path: string, init?: RequestOptions): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (
    response.status === 401 &&
    typeof window !== "undefined" &&
    !path.startsWith("/api/v1/auth/login") &&
    !path.startsWith("/api/v1/auth/register")
  ) {
    setAuthToken(null);
    window.location.href = "/login";
  }
  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const data = (await response.json()) as {
        detail?: string | Array<{ msg?: string; loc?: Array<string | number> }>;
      };
      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data.detail) && data.detail.length > 0) {
        message = data.detail
          .map((item) => item.msg ?? "Invalid input")
          .join("; ");
      }
    } catch {
      // Keep fallback status message when response body is not JSON
    }
    throw new ApiError(message, response.status);
  }

  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET" && typeof window !== "undefined") {
    const msg =
      init?.successMessage ??
      (method === "DELETE"
        ? "Deleted successfully"
        : method === "POST"
          ? "Created successfully"
          : "Updated successfully");
    window.dispatchEvent(new CustomEvent("crm:toast", { detail: { message: msg, kind: "success" } }));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export async function checkApiHealth(): Promise<{ status: string }> {
  return request<{ status: string }>("/health");
}

export async function listCustomers(params?: {
  search?: string;
  status?: CustomerStatus | "";
  sort?: string;
  limit?: number;
  offset?: number;
}): Promise<CustomerListResponse> {
  const query = new URLSearchParams();
  if (params?.search?.trim()) {
    query.set("search", params.search.trim());
  }
  if (params?.status) {
    query.set("status", params.status);
  }
  if (params?.sort) {
    query.set("sort", params.sort);
  }
  if (params?.limit !== undefined) {
    query.set("limit", String(params.limit));
  }
  if (params?.offset !== undefined) {
    query.set("offset", String(params.offset));
  }

  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<CustomerListResponse>(`/api/v1/customers${suffix}`);
}

export async function createCustomer(payload: CustomerCreate): Promise<Customer> {
  return request<Customer>("/api/v1/customers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getCustomer(id: number): Promise<Customer> {
  return request<Customer>(`/api/v1/customers/${id}`);
}

export async function updateCustomer(
  id: number,
  payload: CustomerUpdate,
): Promise<Customer> {
  return request<Customer>(`/api/v1/customers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteCustomer(id: number): Promise<void> {
  return request<void>(`/api/v1/customers/${id}`, {
    method: "DELETE",
  });
}

export async function listInteractions(
  customerId: number,
  params?: {
    type?: InteractionType | "";
    limit?: number;
    offset?: number;
  },
): Promise<InteractionListResponse> {
  const query = new URLSearchParams();
  if (params?.type) {
    query.set("type", params.type);
  }
  if (params?.limit !== undefined) {
    query.set("limit", String(params.limit));
  }
  if (params?.offset !== undefined) {
    query.set("offset", String(params.offset));
  }

  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<InteractionListResponse>(
    `/api/v1/customers/${customerId}/interactions${suffix}`,
  );
}

export async function createInteraction(
  customerId: number,
  payload: InteractionCreate,
): Promise<Interaction> {
  return request<Interaction>(`/api/v1/customers/${customerId}/interactions`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteInteraction(
  customerId: number,
  interactionId: number,
): Promise<void> {
  return request<void>(
    `/api/v1/customers/${customerId}/interactions/${interactionId}`,
    {
      method: "DELETE",
    },
  );
}

export async function listDeals(params?: {
  customerId?: number;
  stage?: DealStage | "";
  search?: string;
  sort?: string;
  limit?: number;
  offset?: number;
}): Promise<DealListResponse> {
  const query = new URLSearchParams();
  if (params?.customerId !== undefined) {
    query.set("customer_id", String(params.customerId));
  }
  if (params?.stage) {
    query.set("stage", params.stage);
  }
  if (params?.search?.trim()) {
    query.set("search", params.search.trim());
  }
  if (params?.sort) {
    query.set("sort", params.sort);
  }
  if (params?.limit !== undefined) {
    query.set("limit", String(params.limit));
  }
  if (params?.offset !== undefined) {
    query.set("offset", String(params.offset));
  }

  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<DealListResponse>(`/api/v1/deals${suffix}`);
}

export async function createDeal(payload: DealCreate): Promise<Deal> {
  return request<Deal>("/api/v1/deals", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateDeal(
  id: number,
  payload: DealUpdate,
): Promise<Deal> {
  return request<Deal>(`/api/v1/deals/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteDeal(id: number): Promise<void> {
  return request<void>(`/api/v1/deals/${id}`, {
    method: "DELETE",
  });
}

export async function listTasks(params?: {
  customerId?: number;
  dealId?: number;
  status?: TaskStatus | "";
  search?: string;
  sort?: string;
  limit?: number;
  offset?: number;
}): Promise<TaskListResponse> {
  const query = new URLSearchParams();
  if (params?.customerId !== undefined) {
    query.set("customer_id", String(params.customerId));
  }
  if (params?.dealId !== undefined) {
    query.set("deal_id", String(params.dealId));
  }
  if (params?.status) {
    query.set("status", params.status);
  }
  if (params?.search?.trim()) {
    query.set("search", params.search.trim());
  }
  if (params?.sort) {
    query.set("sort", params.sort);
  }
  if (params?.limit !== undefined) {
    query.set("limit", String(params.limit));
  }
  if (params?.offset !== undefined) {
    query.set("offset", String(params.offset));
  }

  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<TaskListResponse>(`/api/v1/tasks${suffix}`);
}

export async function createTask(payload: TaskCreate): Promise<Task> {
  return request<Task>("/api/v1/tasks", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getTask(id: number): Promise<Task> {
  return request<Task>(`/api/v1/tasks/${id}`);
}

export async function updateTask(id: number, payload: TaskUpdate): Promise<Task> {
  return request<Task>(`/api/v1/tasks/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteTask(id: number): Promise<void> {
  return request<void>(`/api/v1/tasks/${id}`, {
    method: "DELETE",
  });
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  return request<DashboardSummary>("/api/v1/dashboard/summary");
}

export async function searchGlobal(q: string, limit?: number): Promise<SearchResults> {
  const query = new URLSearchParams();
  query.set("q", q.trim());
  if (limit !== undefined) {
    query.set("limit", String(limit));
  }
  return request<SearchResults>(`/api/v1/search?${query.toString()}`);
}


export async function getPipelineReport(): Promise<PipelineReport> {
  return request<PipelineReport>("/api/v1/reports/pipeline");
}

export async function getConversionReport(): Promise<ConversionReport> {
  return request<ConversionReport>("/api/v1/reports/conversion");
}

export async function getRevenueByMonthReport(months?: number): Promise<RevenueByMonthReport> {
  const query = new URLSearchParams();
  if (months !== undefined) query.set("months", String(months));
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<RevenueByMonthReport>(`/api/v1/reports/revenue-by-month${suffix}`);
}

export async function getTasksReport(): Promise<TasksReport> {
  return request<TasksReport>("/api/v1/reports/tasks");
}

export async function getCustomersReport(): Promise<CustomersReport> {
  return request<CustomersReport>("/api/v1/reports/customers");
}


export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export async function loginApi(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function registerApi(email: string, password: string, name: string): Promise<AuthResponse> {
  return request<AuthResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, name }),
  });
}

export async function getMe(): Promise<User> {
  return request<User>("/api/v1/auth/me");
}

export async function updateProfile(payload: { name: string }): Promise<User> {
  return request<User>("/api/v1/auth/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
    successMessage: "Profile updated",
  });
}

export async function changePassword(payload: {
  current_password: string;
  new_password: string;
}): Promise<{ status: string; message: string }> {
  return request<{ status: string; message: string }>("/api/v1/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
    successMessage: "Password updated",
  });
}


export async function listActivities(params?: {
  entityType?: string;
  entityId?: number;
  limit?: number;
  offset?: number;
}): Promise<ActivityListResponse> {
  const query = new URLSearchParams();
  if (params?.entityType) query.set("entity_type", params.entityType);
  if (params?.entityId !== undefined) query.set("entity_id", String(params.entityId));
  if (params?.limit !== undefined) query.set("limit", String(params.limit));
  if (params?.offset !== undefined) query.set("offset", String(params.offset));
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<ActivityListResponse>(`/api/v1/activities${suffix}`);
}


export async function listAttachments(entityType?: string, entityId?: number): Promise<Attachment[]> {
  const query = new URLSearchParams();
  if (entityType) query.set("entity_type", entityType);
  if (entityId && entityId > 0) query.set("entity_id", String(entityId));
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<Attachment[]>(`/api/v1/attachments${suffix}`);
}

export async function uploadAttachment(entityType: string, entityId: number, file: File): Promise<Attachment> {
  loadAuthToken();
  const form = new FormData();
  form.append("file", file);
  const token = getAuthToken();
  const response = await fetch(`${API_BASE_URL}/api/v1/attachments?entity_type=${encodeURIComponent(entityType)}&entity_id=${entityId}`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!response.ok) throw new Error("Upload failed");
  return (await response.json()) as Attachment;
}

export function attachmentDownloadUrl(id: number): string {
  return `${API_BASE_URL}/api/v1/attachments/${id}/download`;
}

export async function downloadAttachment(id: number, fallbackFilename = "attachment"): Promise<void> {
  loadAuthToken();
  const token = getAuthToken();
  const response = await fetch(attachmentDownloadUrl(id), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
  });
  if (response.status === 401 && typeof window !== "undefined") {
    setAuthToken(null);
    window.location.href = "/login";
    throw new ApiError("Not authenticated", 401);
  }
  if (!response.ok) {
    throw new ApiError(`Download failed with status ${response.status}`, response.status);
  }
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename="([^"]+)"/i.exec(disposition);
  const filename = match?.[1] || fallbackFilename;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function deleteAttachment(id: number): Promise<void> {
  return request<void>(`/api/v1/attachments/${id}`, { method: "DELETE" });
}


export async function listViews(entityType?: string): Promise<SavedView[]> {
  const query = new URLSearchParams();
  if (entityType) query.set("entity_type", entityType);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<SavedView[]>(`/api/v1/views${suffix}`);
}

export async function createView(payload: {
  name: string;
  entity_type: string;
  filters?: Record<string, unknown>;
  sort?: string | null;
}): Promise<SavedView> {
  return request<SavedView>("/api/v1/views", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteView(id: number): Promise<void> {
  return request<void>(`/api/v1/views/${id}`, { method: "DELETE" });
}

export interface TrashResponse {
  customers: Array<Customer & { deleted_at: string | null }>;
  deals: Array<Deal & { deleted_at: string | null }>;
  tasks: Array<Task & { deleted_at: string | null }>;
}

export async function listTrash(): Promise<TrashResponse> {
  return request<TrashResponse>("/api/v1/trash");
}

export async function restoreCustomer(id: number): Promise<Customer> {
  return request<Customer>(`/api/v1/customers/${id}/restore`, {
    method: "POST",
    successMessage: "Customer restored",
  });
}

export async function restoreDeal(id: number): Promise<Deal> {
  return request<Deal>(`/api/v1/deals/${id}/restore`, {
    method: "POST",
    successMessage: "Deal restored",
  });
}

export async function restoreTask(id: number): Promise<Task> {
  return request<Task>(`/api/v1/tasks/${id}/restore`, {
    method: "POST",
    successMessage: "Task restored",
  });
}

export async function purgeTrashItem(
  entityType: "customers" | "deals" | "tasks",
  id: number,
): Promise<void> {
  return request<void>(`/api/v1/trash/${entityType}/${id}`, {
    method: "DELETE",
    successMessage: "Permanently deleted",
  });
}
