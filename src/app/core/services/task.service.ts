import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateTaskRequest, Task, UpdateTaskRequest } from '../models/kanban.model';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/tasks`;

  /** Search/filter the workspace tasks (all params optional). With no params returns every task. */
  search(params?: { q?: string; completed?: boolean; assignee?: string }): Observable<Task[]> {
    const qs: string[] = [];
    if (params?.q) { qs.push(`q=${encodeURIComponent(params.q)}`); }
    if (params?.completed != null) { qs.push(`completed=${params.completed}`); }
    if (params?.assignee) { qs.push(`assignee=${encodeURIComponent(params.assignee)}`); }
    return this.http.get<Task[]>(`${this.base}/search${qs.length ? '?' + qs.join('&') : ''}`);
  }

  create(req: CreateTaskRequest): Observable<Task> {
    return this.http.post<Task>(this.base, req);
  }

  update(id: number, req: UpdateTaskRequest): Observable<Task> {
    return this.http.put<Task>(`${this.base}/${id}`, req);
  }

  move(id: number, columnId: number, position: number): Observable<Task> {
    return this.http.patch<Task>(`${this.base}/${id}/move`, { columnId, position });
  }

  /** Assign/unassign a task to a workspace member (MANAGER/OWNER). assigneeId null = unassign. */
  assign(id: number, assigneeId: number | null): Observable<Task> {
    return this.http.patch<Task>(`${this.base}/${id}/assign`, { assigneeId });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
