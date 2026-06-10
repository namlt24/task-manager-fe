import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { WorkspaceService } from '../../core/services/workspace.service';
import { InvitationPreview, WorkspaceRole } from '../../core/models/workspace.model';

@Component({
  selector: 'app-accept-invite',
  standalone: true,
  imports: [],
  templateUrl: './accept.component.html',
  styleUrl: './accept.component.scss'
})
export class AcceptInviteComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private workspaceService = inject(WorkspaceService);

  readonly roleLabel: Record<WorkspaceRole, string> = {
    OWNER: 'Chủ sở hữu', MANAGER: 'Quản lý', MEMBER: 'Thành viên'
  };

  loading = signal(true);
  accepting = signal(false);
  preview = signal<InvitationPreview | null>(null);
  error = signal<string | null>(null);

  private token = '';

  constructor() {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!this.token) {
      this.error.set('Liên kết lời mời không hợp lệ.');
      this.loading.set(false);
      return;
    }
    this.workspaceService.previewInvitation(this.token).subscribe({
      next: (p) => { this.preview.set(p); this.loading.set(false); },
      error: () => { this.error.set('Không tải được lời mời.'); this.loading.set(false); }
    });
  }

  accept(): void {
    this.accepting.set(true);
    this.error.set(null);
    this.workspaceService.acceptInvitation(this.token).subscribe({
      next: () => {
        // Reload so every page picks up the newly joined workspace as current.
        window.location.href = '/board';
      },
      error: (err) => {
        this.error.set(err?.error?.detail ?? 'Không chấp nhận được lời mời.');
        this.accepting.set(false);
      }
    });
  }

  goHome(): void {
    this.router.navigate(['/dashboard']);
  }
}
