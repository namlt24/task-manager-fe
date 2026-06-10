export type WorkspaceRole = 'OWNER' | 'MANAGER' | 'MEMBER';

export interface Workspace {
  id: number;
  name: string;
  ownerId: number;
  role: WorkspaceRole;
  memberCount: number;
}

export interface WorkspaceMember {
  userId: number;
  email: string | null;
  fullName: string | null;
  role: WorkspaceRole;
}

export interface Invitation {
  id: number;
  email: string;
  role: WorkspaceRole;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export interface InvitationPreview {
  workspaceId: number | null;
  workspaceName: string | null;
  role: WorkspaceRole | null;
  invitedEmail: string | null;
  inviterName: string | null;
  valid: boolean;
  alreadyMember: boolean;
  reason: string | null;
}
