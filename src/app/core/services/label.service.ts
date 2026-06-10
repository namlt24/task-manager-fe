import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Label } from '../models/kanban.model';

@Injectable({ providedIn: 'root' })
export class LabelService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/labels`;

  list(): Observable<Label[]> {
    return this.http.get<Label[]>(this.base);
  }

  create(body: { name: string; color?: string | null }): Observable<Label> {
    return this.http.post<Label>(this.base, body);
  }

  update(id: number, body: { name: string; color?: string | null }): Observable<Label> {
    return this.http.put<Label>(`${this.base}/${id}`, body);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
