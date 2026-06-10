import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Note, NoteRequest } from '../models/note.model';

@Injectable({ providedIn: 'root' })
export class NoteService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/notes`;

  list(taskId?: number): Observable<Note[]> {
    const url = taskId != null ? `${this.base}?taskId=${taskId}` : this.base;
    return this.http.get<Note[]>(url);
  }

  create(body: NoteRequest): Observable<Note> {
    return this.http.post<Note>(this.base, body);
  }

  update(id: number, body: NoteRequest): Observable<Note> {
    return this.http.put<Note>(`${this.base}/${id}`, body);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
