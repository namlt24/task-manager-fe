import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BoardColumn, BoardDetail, BoardSummary } from '../models/kanban.model';

@Injectable({ providedIn: 'root' })
export class BoardService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/boards`;

  listBoards(): Observable<BoardSummary[]> {
    return this.http.get<BoardSummary[]>(this.base);
  }

  getDetail(boardId: number): Observable<BoardDetail> {
    return this.http.get<BoardDetail>(`${this.base}/${boardId}`);
  }

  createBoard(name: string): Observable<BoardSummary> {
    return this.http.post<BoardSummary>(this.base, { name });
  }

  addColumn(boardId: number, name: string): Observable<BoardColumn> {
    return this.http.post<BoardColumn>(`${this.base}/${boardId}/columns`, { name });
  }

  renameColumn(columnId: number, name: string): Observable<BoardColumn> {
    return this.http.put<BoardColumn>(`${environment.apiUrl}/columns/${columnId}`, { name });
  }

  deleteColumn(columnId: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/columns/${columnId}`);
  }

  reorderColumns(boardId: number, columnIds: number[]): Observable<void> {
    return this.http.patch<void>(`${this.base}/${boardId}/columns/reorder`, { columnIds });
  }
}
