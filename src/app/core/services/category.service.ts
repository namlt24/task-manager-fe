import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Category } from '../models/kanban.model';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/categories`;

  list(): Observable<Category[]> {
    return this.http.get<Category[]>(this.base);
  }

  create(body: { name: string; color?: string | null; icon?: string | null }): Observable<Category> {
    return this.http.post<Category>(this.base, body);
  }

  update(id: number, body: { name: string; color?: string | null; icon?: string | null }): Observable<Category> {
    return this.http.put<Category>(`${this.base}/${id}`, body);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
