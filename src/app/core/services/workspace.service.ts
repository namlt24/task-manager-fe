import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Invitation, InvitationPreview, Workspace, WorkspaceMember, WorkspaceRole } from '../models/workspace.model';

const CURRENT_KEY = 'tm_workspace_id';

@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/workspaces`;

  readonly workspaces = signal<Workspace[]>([]);
  readonly currentId = signal<number | null>(this.readStored());
  readonly current = computed(() =>
    this.workspaces().find(w => w.id === this.currentId()) ?? null);
  readonly currentRole = computed<WorkspaceRole | null>(() => this.current()?.role ?? null);
  readonly isManager = computed(() => {
    const r = this.currentRole();
    return r === 'OWNER' || r === 'MANAGER';
  });

  /** The header value used by the interceptor (null until workspaces load). */
  get headerId(): number | null {
    return this.currentId();
  }

  load(): Observable<Workspace[]> {
    return this.http.get<Workspace[]>(this.base).pipe(
      tap(list => {
        this.workspaces.set(list);
        // Pick a valid current workspace: stored one if still a member, else the first (personal).
        const stored = this.currentId();
        const valid = stored != null && list.some(w => w.id === stored);
        if (!valid && list.length) {
          this.setCurrent(list[0].id);
        }
      })
    );
  }

  create(name: string): Observable<Workspace> {
    return this.http.post<Workspace>(this.base, { name }).pipe(
      tap(ws => {
        this.workspaces.update(list => [...list, ws]);
        this.setCurrent(ws.id);
      })
    );
  }

  setCurrent(id: number): void {
    this.currentId.set(id);
    localStorage.setItem(CURRENT_KEY, String(id));
  }

  members(workspaceId: number): Observable<WorkspaceMember[]> {
    return this.http.get<WorkspaceMember[]>(`${this.base}/${workspaceId}/members`);
  }

  changeRole(workspaceId: number, userId: number, role: WorkspaceRole): Observable<void> {
    return this.http.patch<void>(`${this.base}/${workspaceId}/members/${userId}/role`, { role });
  }

  removeMember(workspaceId: number, userId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${workspaceId}/members/${userId}`);
  }

  // ---- Invitations ----

  invitations(workspaceId: number): Observable<Invitation[]> {
    return this.http.get<Invitation[]>(`${this.base}/${workspaceId}/invitations`);
  }

  invite(workspaceId: number, email: string, role: WorkspaceRole): Observable<Invitation> {
    return this.http.post<Invitation>(`${this.base}/${workspaceId}/invitations`, { email, role });
  }

  revokeInvitation(workspaceId: number, invitationId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${workspaceId}/invitations/${invitationId}`);
  }

  previewInvitation(token: string): Observable<InvitationPreview> {
    return this.http.get<InvitationPreview>(`${environment.apiUrl}/invitations/${token}`);
  }

  acceptInvitation(token: string): Observable<Workspace> {
    return this.http.post<Workspace>(`${environment.apiUrl}/invitations/accept`, { token }).pipe(
      tap(ws => {
        // Add/replace the joined workspace and switch to it.
        this.workspaces.update(list => [...list.filter(w => w.id !== ws.id), ws]);
        this.setCurrent(ws.id);
      })
    );
  }

  clear(): void {
    this.workspaces.set([]);
    this.currentId.set(null);
    localStorage.removeItem(CURRENT_KEY);
  }

  private readStored(): number | null {
    const v = localStorage.getItem(CURRENT_KEY);
    return v ? Number(v) : null;
  }
}
