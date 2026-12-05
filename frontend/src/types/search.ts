import type { Customer } from "@/types/customer";
import type { Deal } from "@/types/deal";
import type { Task } from "@/types/task";

export interface SearchResults {
  query: string;
  customers: Customer[];
  deals: Deal[];
  tasks: Task[];
}