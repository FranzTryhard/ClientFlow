export interface Activity {
  id: number;
  entity_type: string;
  entity_id: number;
  action: string;
  actor: string | null;
  details: string | null;
  created_at: string;
}

export interface ActivityListResponse {
  items: Activity[];
  total: number;
  limit: number;
  offset: number;
  has_more?: boolean;
}