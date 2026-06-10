import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Attachment } from '../models/kanban.model';

@Injectable({ providedIn: 'root' })
export class AttachmentService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  list(taskId: number): Observable<Attachment[]> {
    return this.http.get<Attachment[]>(`${this.base}/tasks/${taskId}/attachments`);
  }

  upload(taskId: number, file: File): Observable<Attachment> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<Attachment>(`${this.base}/tasks/${taskId}/attachments`, form);
  }

  /** Downloads via HttpClient so the JWT interceptor attaches the bearer token. */
  download(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/attachments/${id}/download`, { responseType: 'blob' });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/attachments/${id}`);
  }
}
