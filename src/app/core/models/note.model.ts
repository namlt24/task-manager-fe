export interface Note {
  id: number;
  taskId?: number | null;
  title: string;
  content?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NoteRequest {
  title: string;
  content?: string | null;
  taskId?: number | null;
}
