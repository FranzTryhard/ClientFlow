export interface Attachment {
  id: number;
  entity_type: string;
  entity_id: number;
  filename: string;
  content_type: string | null;
  size_bytes: number;
  created_at: string;
}