export interface Activity {
  id: number;
  type: string;
  taskId: number | null;
  actorId: number | null;
  actorName: string | null;
  message: string;
  createdAt: string;
}
