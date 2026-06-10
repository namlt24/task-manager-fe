import { Priority } from './kanban.model';

export interface CategoryCount {
  categoryId: number;
  name: string;
  color?: string | null;
  count: number;
}

export interface ReportSummary {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  completionRate: number;            // 0..100
  byPriority: Record<Priority, number>;
  byCategory: CategoryCount[];
  trackedTodaySeconds: number;
  trackedWeekSeconds: number;
  streakDays: number;
}

export interface DayStat {
  date: string;        // yyyy-MM-dd
  created: number;
  completed: number;
  trackedSeconds: number;
}

export interface Productivity {
  days: DayStat[];
}

export interface CalendarItem {
  taskId: number;
  title: string;
  dueDate: string;
  completed: boolean;
  priority: Priority;
  categoryColor?: string | null;
}
