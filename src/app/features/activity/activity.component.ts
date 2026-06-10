import { Component, computed, effect, inject } from '@angular/core';
import { ActivityService } from '../../core/services/activity.service';
import { WorkspaceService } from '../../core/services/workspace.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { Activity } from '../../core/models/activity.model';

@Component({
  selector: 'app-activity',
  standalone: true,
  imports: [],
  templateUrl: './activity.component.html',
  styleUrl: './activity.component.scss'
})
export class ActivityComponent {
  private activityService = inject(ActivityService);
  private workspaceService = inject(WorkspaceService);
  private realtime = inject(RealtimeService);

  current = this.workspaceService.current;
  realtimeOn = this.realtime.connected;
  items: Activity[] = [];
  loading = true;
  error: string | null = null;

  private liveId = -1;
  private loadedFor: number | null = null;

  constructor() {
    // Load the feed once the workspace resolves.
    effect(() => {
      const ws = this.current();
      if (ws && ws.id !== this.loadedFor) {
        this.loadedFor = ws.id;
        this.load(ws.id);
      }
    });
    // Prepend live activity (assignment/completion) as it streams in over STOMP.
    effect(() => {
      const ev = this.realtime.lastEvent();
      if (!ev || !this.current() || ev.workspaceId !== this.current()!.id) { return; }
      if (ev.type !== 'TASK_ASSIGNED' && ev.type !== 'TASK_COMPLETED') { return; }
      this.items = [{
        id: this.liveId--,
        type: ev.type,
        taskId: ev.taskId,
        actorId: ev.actorId,
        actorName: null,
        message: ev.message ?? ev.title ?? 'Hoạt động mới',
        createdAt: new Date().toISOString()
      }, ...this.items];
    });
  }

  private load(workspaceId: number): void {
    this.loading = true;
    this.error = null;
    this.activityService.list(workspaceId).subscribe({
      next: (a) => { this.items = a; this.loading = false; },
      error: () => { this.error = 'Không tải được nhật ký hoạt động'; this.loading = false; }
    });
  }

  icon(type: string): string {
    if (type === 'TASK_ASSIGNED') { return '📌'; }
    if (type === 'TASK_COMPLETED') { return '✅'; }
    return '•';
  }

  initial(name: string | null): string {
    return (name || '?').charAt(0).toUpperCase();
  }

  timeAgo(iso: string): string {
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) { return 'vừa xong'; }
    if (m < 60) { return `${m} phút trước`; }
    const h = Math.floor(m / 60);
    if (h < 24) { return `${h} giờ trước`; }
    return `${Math.floor(h / 24)} ngày trước`;
  }

  trackItem = (_: number, a: Activity) => a.id;
}
