export interface DashboardRecentActivity {
  id: number;
  customer_id: number;
  customer_name: string | null;
  interaction_type: string;
  summary: string;
  occurred_at: string;
}

export interface DashboardRecentDeal {
  id: number;
  title: string;
  amount: string;
  stage: string;
  customer_name: string | null;
  created_at: string;
}

export interface DashboardSummary {
  customers: {
    total: number;
    by_status: { lead: number; active: number; inactive: number };
  };
  deals: {
    total: number;
    open_count: number;
    won_count: number;
    lost_count: number;
    open_value: string;
    by_stage: {
      qualified: number;
      proposal: number;
      negotiation: number;
      won: number;
      lost: number;
    };
  };
  tasks: {
    total: number;
    pending: number;
    done: number;
    overdue: number;
  };
  recent_activity: DashboardRecentActivity[];
  recent_deals: DashboardRecentDeal[];
}