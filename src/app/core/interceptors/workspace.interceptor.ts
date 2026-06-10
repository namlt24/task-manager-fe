import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { WorkspaceService } from '../services/workspace.service';

/** Attaches the current workspace id so the backend scopes data to it. */
export const workspaceInterceptor: HttpInterceptorFn = (req, next) => {
  const workspaceService = inject(WorkspaceService);
  const id = workspaceService.headerId;
  if (id != null) {
    return next(req.clone({ setHeaders: { 'X-Workspace-Id': String(id) } }));
  }
  return next(req);
};
