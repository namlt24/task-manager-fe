import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AppNotification } from '../models/kanban.model';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  /** Reactive state consumed by the topbar bell. */
  readonly notifications = signal<AppNotification[]>([]);
  readonly unreadCount = signal<number>(0);

  list(unread = false): Observable<AppNotification[]> {
    const url = `${this.base}/notifications${unread ? '?unread=true' : ''}`;
    return this.http.get<AppNotification[]>(url).pipe(
      tap(items => {
        this.notifications.set(items);
        this.unreadCount.set(items.filter(n => !n.read).length);
      })
    );
  }

  /** Lightweight poll for just the unread badge count. */
  refreshCount(): Observable<{ count: number }> {
    return this.http.get<{ count: number }>(`${this.base}/notifications/unread-count`).pipe(
      tap(res => this.unreadCount.set(res.count))
    );
  }

  markRead(id: number): Observable<AppNotification> {
    return this.http.patch<AppNotification>(`${this.base}/notifications/${id}/read`, {}).pipe(
      tap(() => {
        this.notifications.update(list => list.map(n => (n.id === id ? { ...n, read: true } : n)));
        this.unreadCount.update(c => Math.max(0, c - 1));
      })
    );
  }

  markAllRead(): Observable<void> {
    return this.http.patch<void>(`${this.base}/notifications/read-all`, {}).pipe(
      tap(() => {
        this.notifications.update(list => list.map(n => ({ ...n, read: true })));
        this.unreadCount.set(0);
      })
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/notifications/${id}`).pipe(
      tap(() => {
        const removed = this.notifications().find(n => n.id === id);
        this.notifications.update(list => list.filter(n => n.id !== id));
        if (removed && !removed.read) {
          this.unreadCount.update(c => Math.max(0, c - 1));
        }
      })
    );
  }
}
