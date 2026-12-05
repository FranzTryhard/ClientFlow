export interface SavedView {
  id: number;
  name: string;
  entity_type: string;
  filters: Record<string, unknown>;
  sort: string | null;
  created_at: string;
}