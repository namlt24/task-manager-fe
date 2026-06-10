import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CalendarItem, Productivity, ReportSummary } from '../models/report.model';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/reports`;

  summary(): Observable<ReportSummary> {
    return this.http.get<ReportSummary>(`${this.base}/summary`);
  }

  productivity(days = 14): Observable<Productivity> {
    return this.http.get<Productivity>(`${this.base}/productivity?days=${days}`);
  }

  calendar(from: string, to: string): Observable<CalendarItem[]> {
    return this.http.get<CalendarItem[]>(
      `${this.base}/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
  }

  /** Downloads via HttpClient blob so the JWT interceptor attaches the bearer token. */
  exportCsv(): Observable<Blob> {
    return this.http.get(`${this.base}/export`, { responseType: 'blob' });
  }
}
