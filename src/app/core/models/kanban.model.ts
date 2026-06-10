export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type RecurrenceFreq = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface Label {
  id: number;
  name: string;
  color?: string | null;
}

export interface Category {
  id: number;
  name: string;
  color?: string | null;
  icon?: string | null;
  position: number;
}

export interface Subtask {
  id: number;
  taskId: number;
  title: string;
  completed: boolean;
  position: number;
}

export interface Attachment {
  id: number;
  taskId: number;
  filename: string;
  contentType?: string | null;
  size: number;
  createdAt: string;
}

export interface Task {
  id: number;
  boardId: number;
  columnId: number;
  categoryId?: number | null;
  assigneeId?: number | null;
  title: string;
  description?: string | null;
  priority: Priority;
  dueDate?: string | null;
  remindAt?: string | null;
  recurrenceFreq?: RecurrenceFreq | null;
  recurrenceInterval?: number | null;
  recurrenceUntil?: string | null;
  position: number;
  completed: boolean;
  labels: Label[];
  subtaskTotal: number;
  subtaskDone: number;
  attachmentCount: number;
  trackedSeconds: number;
}

export type TimeEntrySource = 'STOPWATCH' | 'POMODORO';

export interface TimeEntry {
  id: number;
  taskId?: number | null;
  source: TimeEntrySource;
  startedAt: string;
  endedAt?: string | null;
  durationSeconds?: number | null;
  note?: string | null;
}

export interface BoardColumn {
  id: number;
  name: string;
  position: number;
  tasks: Task[];
}

export interface BoardDetail {
  id: number;
  name: string;
  columns: BoardColumn[];
}

export interface BoardSummary {
  id: number;
  name: string;
  position: number;
}

export interface CreateTaskRequest {
  boardId: number;
  columnId: number;
  title: string;
  description?: string | null;
  priority?: Priority;
  dueDate?: string | null;
  remindAt?: string | null;
  recurrenceFreq?: RecurrenceFreq | null;
  recurrenceInterval?: number | null;
  recurrenceUntil?: string | null;
  categoryId?: number | null;
  assigneeId?: number | null;
  labelIds?: number[];
}

export interface UpdateTaskRequest {
  title: string;
  description?: string | null;
  priority?: Priority;
  dueDate?: string | null;
  remindAt?: string | null;
  recurrenceFreq?: RecurrenceFreq | null;
  recurrenceInterval?: number | null;
  recurrenceUntil?: string | null;
  categoryId?: number | null;
  labelIds?: number[];
  completed?: boolean;
}

export type NotificationType = 'REMINDER' | 'RECURRENCE' | 'ASSIGNED' | 'COMPLETED';

export interface AppNotification {
  id: number;
  taskId?: number | null;
  type: NotificationType;
  title: string;
  message?: string | null;
  read: boolean;
  createdAt: string;
}
