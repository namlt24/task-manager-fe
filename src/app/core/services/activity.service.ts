import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Activity } from '../models/activity.model';

@Injectable({ providedIn: 'root' })
export class ActivityService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/workspaces`;

  list(workspaceId: number): Observable<Activity[]> {
    return this.http.get<Activity[]>(`${this.base}/${workspaceId}/activity`);
  }
}
