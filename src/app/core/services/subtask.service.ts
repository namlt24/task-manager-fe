import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Subtask } from '../models/kanban.model';

@Injectable({ providedIn: 'root' })
export class SubtaskService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  list(taskId: number): Observable<Subtask[]> {
    return this.http.get<Subtask[]>(`${this.base}/tasks/${taskId}/subtasks`);
  }

  create(taskId: number, title: string): Observable<Subtask> {
    return this.http.post<Subtask>(`${this.base}/tasks/${taskId}/subtasks`, { title });
  }

  update(id: number, body: { title?: string; completed?: boolean }): Observable<Subtask> {
    return this.http.put<Subtask>(`${this.base}/subtasks/${id}`, body);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/subtasks/${id}`);
  }
}
