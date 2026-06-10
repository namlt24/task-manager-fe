import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TimeEntry, TimeEntrySource } from '../models/kanban.model';

@Injectable({ providedIn: 'root' })
export class TimeEntryService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  /** The currently running session (shared across the app), or null. */
  readonly active = signal<TimeEntry | null>(null);

  /** Loads the running session into the `active` signal (called on app/page load). */
  loadActive(): Observable<TimeEntry | null> {
    return this.http.get<TimeEntry>(`${this.base}/time-entries/active`, { observe: 'response' }).pipe(
      map(res => (res.status === 204 ? null : res.body)),
      tap(entry => this.active.set(entry))
    );
  }

  start(taskId: number | null, source: TimeEntrySource, note?: string): Observable<TimeEntry> {
    return this.http.post<TimeEntry>(`${this.base}/time-entries/start`, { taskId, source, note }).pipe(
      tap(entry => this.active.set(entry))
    );
  }

  stop(id: number): Observable<TimeEntry> {
    return this.http.patch<TimeEntry>(`${this.base}/time-entries/${id}/stop`, {}).pipe(
      tap(() => this.active.set(null))
    );
  }

  list(params?: { taskId?: number; from?: string }): Observable<TimeEntry[]> {
    const qs: string[] = [];
    if (params?.taskId != null) { qs.push(`taskId=${params.taskId}`); }
    if (params?.from) { qs.push(`from=${encodeURIComponent(params.from)}`); }
    const url = `${this.base}/time-entries${qs.length ? '?' + qs.join('&') : ''}`;
    return this.http.get<TimeEntry[]>(url);
  }

  summary(taskId: number): Observable<{ totalSeconds: number }> {
    return this.http.get<{ totalSeconds: number }>(`${this.base}/time-entries/summary?taskId=${taskId}`);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/time-entries/${id}`);
  }
}
