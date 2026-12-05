export interface PipelineStage {
  stage: string;
  count: number;
  total_amount: number;
}

export interface PipelineReport {
  stages: PipelineStage[];
  total_count: number;
  total_amount: number;
}

export interface ConversionReport {
  total: number;
  won: number;
  lost: number;
  win_rate: number;
}

export interface RevenueMonth {
  month: string;
  amount: number;
}

export interface RevenueByMonthReport {
  months: number;
  since: string;
  items: RevenueMonth[];
}

export interface TasksReport {
  total: number;
  pending: number;
  done: number;
  overdue: number;
  due_this_week: number;
}

export interface CustomersReport {
  total: number;
  by_status: Record<string, number>;
}