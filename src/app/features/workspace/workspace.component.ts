import { Component, computed, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WorkspaceService } from '../../core/services/workspace.service';
import { AuthService } from '../../core/services/auth.service';
import { Invitation, WorkspaceMember, WorkspaceRole } from '../../core/models/workspace.model';

@Component({
  selector: 'app-workspace',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './workspace.component.html',
  styleUrl: './workspace.component.scss'
})
export class WorkspaceComponent {
  private workspaceService = inject(WorkspaceService);
  private authService = inject(AuthService);

  readonly assignableRoles: WorkspaceRole[] = ['MANAGER', 'MEMBER'];
  readonly roleLabel: Record<WorkspaceRole, string> = {
    OWNER: 'Chủ sở hữu', MANAGER: 'Quản lý', MEMBER: 'Thành viên'
  };

  current = this.workspaceService.current;
  isManager = this.workspaceService.isManager;
  members: WorkspaceMember[] = [];
  invitations: Invitation[] = [];
  loading = true;
  error: string | null = null;

  // Invite form
  inviteEmail = '';
  inviteRole: WorkspaceRole = 'MEMBER';
  inviting = false;
  inviteError: string | null = null;
  inviteSuccess: string | null = null;

  isOwner = computed(() => this.current()?.role === 'OWNER');
  private myUserId = computed(() => this.authService.currentUser()?.id ?? null);
  private loadedFor: number | null = null;

  constructor() {
    // Load members + invitations once the current workspace resolves (workspaces load asynchronously).
    effect(() => {
      const ws = this.current();
      if (ws && ws.id !== this.loadedFor) {
        this.loadedFor = ws.id;
        this.loadMembers(ws.id);
        if (this.isManager()) {
          this.loadInvitations(ws.id);
        }
      }
    });
  }

  private loadMembers(workspaceId: number): void {
    this.loading = true;
    this.error = null;
    this.workspaceService.members(workspaceId).subscribe({
      next: (m) => { this.members = m; this.loading = false; },
      error: () => { this.error = 'Không tải được danh sách thành viên'; this.loading = false; }
    });
  }

  private loadInvitations(workspaceId: number): void {
    this.workspaceService.invitations(workspaceId).subscribe({
      next: (inv) => { this.invitations = inv; },
      error: () => { /* non-fatal: invite panel just shows empty */ }
    });
  }

  sendInvite(): void {
    const ws = this.current();
    const email = this.inviteEmail.trim();
    if (!ws || !email) { return; }
    this.inviting = true;
    this.inviteError = null;
    this.inviteSuccess = null;
    this.workspaceService.invite(ws.id, email, this.inviteRole).subscribe({
      next: (inv) => {
        this.invitations = [inv, ...this.invitations.filter(i => i.id !== inv.id)];
        this.inviteSuccess = `Đã gửi lời mời tới ${inv.email}`;
        this.inviteEmail = '';
        this.inviteRole = 'MEMBER';
        this.inviting = false;
      },
      error: (err) => {
        this.inviteError = err?.error?.detail ?? 'Không gửi được lời mời';
        this.inviting = false;
      }
    });
  }

  revokeInvite(inv: Invitation): void {
    const ws = this.current();
    if (!ws) { return; }
    if (!confirm(`Thu hồi lời mời tới ${inv.email}?`)) { return; }
    this.workspaceService.revokeInvitation(ws.id, inv.id).subscribe({
      next: () => { this.invitations = this.invitations.filter(i => i.id !== inv.id); },
      error: () => alert('Không thu hồi được lời mời')
    });
  }

  isMe(m: WorkspaceMember): boolean {
    return m.userId === this.myUserId();
  }

  changeRole(m: WorkspaceMember, role: WorkspaceRole): void {
    const ws = this.current();
    if (!ws || m.role === role) { return; }
    this.workspaceService.changeRole(ws.id, m.userId, role).subscribe({
      next: () => { m.role = role; },
      error: () => alert('Không đổi được vai trò')
    });
  }

  remove(m: WorkspaceMember): void {
    const ws = this.current();
    if (!ws) { return; }
    if (!confirm(`Xoá ${m.fullName || m.email} khỏi workspace?`)) { return; }
    this.workspaceService.removeMember(ws.id, m.userId).subscribe({
      next: () => { this.members = this.members.filter(x => x.userId !== m.userId); },
      error: () => alert('Không xoá được thành viên')
    });
  }

  initial(m: WorkspaceMember): string {
    return (m.fullName || m.email || 'U').charAt(0).toUpperCase();
  }
}
