export type InteractionType = "note" | "call" | "email" | "meeting";

export interface Interaction {
  id: number;
  customer_id: number;
  interaction_type: InteractionType;
  summary: string;
  details: string | null;
  occurred_at: string;
  created_at: string;
}

export interface InteractionCreate {
  interaction_type: InteractionType;
  summary: string;
  details?: string | null;
  occurred_at?: string | null;
}

export interface InteractionListResponse {
  items: Interaction[];
  total: number;
  limit: number;
  offset: number;
}
