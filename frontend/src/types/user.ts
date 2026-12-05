export interface User {
  id: number;
  email: string;
  name: string;
  role: "admin" | "member";
  created_at: string;
}