import { Component, OnDestroy, OnInit, effect, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { WorkspaceService } from '../../core/services/workspace.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { AppNotification } from '../../core/models/kanban.model';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss'
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private workspaceService = inject(WorkspaceService);
  private realtime = inject(RealtimeService);
  private router = inject(Router);

  user = this.authService.currentUser;

  workspaces = this.workspaceService.workspaces;
  currentWorkspace = this.workspaceService.current;
  isManager = this.workspaceService.isManager;
  showWorkspaces = false;

  unreadCount = this.notificationService.unreadCount;
  notifications = this.notificationService.notifications;
  showNotifications = false;

  private pollSub?: Subscription;

  constructor() {
    // Open the realtime connection once a workspace is known, re-subscribing when it changes.
    effect(() => {
      const ws = this.currentWorkspace();
      if (ws) { this.realtime.connect(ws.id); }
    });
    // Live badge: any incoming event refreshes the unread count (and the open dropdown).
    effect(() => {
      const ev = this.realtime.lastEvent();
      if (!ev) { return; }
      this.notificationService.refreshCount().subscribe({ error: () => {} });
      if (this.showNotifications) {
        this.notificationService.list().subscribe({ error: () => {} });
      }
    });
  }

  private readonly titles: Record<string, string> = {
    '/dashboard': 'Tổng quan',
    '/board': 'Kanban',
    '/my-tasks': 'Việc của tôi',
    '/notes': 'Ghi chú',
    '/timer': 'Pomodoro',
    '/calendar': 'Lịch',
    '/workspace': 'Thành viên',
    '/activity': 'Hoạt động'
  };

  get pageTitle(): string {
    const path = this.router.url.split('?')[0];
    return this.titles[path] ?? 'Tổng quan';
  }

  ngOnInit(): void {
    if (!this.user()) {
      this.authService.loadCurrentUser().subscribe();
    }
    this.workspaceService.load().subscribe({ error: () => {} });
    // Initial badge + poll every 60s.
    this.notificationService.refreshCount().subscribe({ error: () => {} });
    this.pollSub = interval(60_000).subscribe(() =>
      this.notificationService.refreshCount().subscribe({ error: () => {} })
    );
  }

  ngOnDestroy(): void {
    this.pollSub?.unsubscribe();
  }

  toggleNotifications(): void {
    this.showNotifications = !this.showNotifications;
    if (this.showNotifications) {
      this.notificationService.list().subscribe({ error: () => {} });
    }
  }

  openNotification(n: AppNotification): void {
    if (!n.read) {
      this.notificationService.markRead(n.id).subscribe({ error: () => {} });
    }
    this.showNotifications = false;
    if (n.taskId) {
      this.router.navigate(['/board']);
    }
  }

  markAllRead(): void {
    this.notificationService.markAllRead().subscribe({ error: () => {} });
  }

  removeNotification(n: AppNotification, event: Event): void {
    event.stopPropagation();
    this.notificationService.delete(n.id).subscribe({ error: () => {} });
  }

  timeAgo(iso: string): string {
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'vừa xong';
    if (m < 60) return `${m} phút trước`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} giờ trước`;
    const d = Math.floor(h / 24);
    return `${d} ngày trước`;
  }

  toggleWorkspaces(): void {
    this.showWorkspaces = !this.showWorkspaces;
  }

  switchWorkspace(id: number): void {
    this.showWorkspaces = false;
    if (id === this.workspaceService.currentId()) { return; }
    this.workspaceService.setCurrent(id);
    // Reload so every page re-fetches data for the newly selected workspace.
    window.location.reload();
  }

  createWorkspace(): void {
    const name = prompt('Tên workspace mới:');
    if (!name || !name.trim()) { return; }
    this.workspaceService.create(name.trim()).subscribe({
      next: () => window.location.reload()
    });
  }

  logout(): void {
    this.realtime.disconnect();
    this.workspaceService.clear();
    this.authService.logout();
  }
}
