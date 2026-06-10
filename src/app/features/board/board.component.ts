import { CdkDragDrop, DragDropModule, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';
import { Component, OnDestroy, OnInit, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { marked } from 'marked';
import { forkJoin } from 'rxjs';
import { BoardService } from '../../core/services/board.service';
import { CategoryService } from '../../core/services/category.service';
import { LabelService } from '../../core/services/label.service';
import { TaskService } from '../../core/services/task.service';
import { SubtaskService } from '../../core/services/subtask.service';
import { AttachmentService } from '../../core/services/attachment.service';
import { TimeEntryService } from '../../core/services/time-entry.service';
import { NoteService } from '../../core/services/note.service';
import { WorkspaceService } from '../../core/services/workspace.service';
import { AuthService } from '../../core/services/auth.service';
import { RealtimeService } from '../../core/services/realtime.service';
import {
  Attachment, BoardColumn, BoardDetail, Category, Label, Priority, RecurrenceFreq, Subtask, Task, TimeEntry
} from '../../core/models/kanban.model';
import { WorkspaceMember } from '../../core/models/workspace.model';
import { Note } from '../../core/models/note.model';

interface TaskForm {
  title: string;
  description: string;
  priority: Priority;
  dueDate: string;          // datetime-local value
  remindAt: string;         // datetime-local value
  recurrenceFreq: RecurrenceFreq | '';
  recurrenceInterval: number;
  recurrenceUntil: string;  // datetime-local value
  categoryId: number | null;
  labelIds: number[];
  completed: boolean;
}

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [DragDropModule, FormsModule],
  templateUrl: './board.component.html',
  styleUrl: './board.component.scss'
})
export class BoardComponent implements OnInit, OnDestroy {
  private boardService = inject(BoardService);
  private taskService = inject(TaskService);
  private categoryService = inject(CategoryService);
  private labelService = inject(LabelService);
  private subtaskService = inject(SubtaskService);
  private attachmentService = inject(AttachmentService);
  private timeService = inject(TimeEntryService);
  private noteService = inject(NoteService);
  private workspaceService = inject(WorkspaceService);
  private authService = inject(AuthService);
  private realtime = inject(RealtimeService);

  isManager = this.workspaceService.isManager;
  members: WorkspaceMember[] = [];

  constructor() {
    // Live board: when another member assigns/completes a task, reload so it shows without F5.
    effect(() => {
      const ev = this.realtime.lastEvent();
      if (!ev || this.loading) { return; }
      const myId = this.authService.currentUser()?.id ?? null;
      if (ev.actorId && ev.actorId === myId) { return; }   // ignore my own actions
      if (ev.type === 'TASK_ASSIGNED' || ev.type === 'TASK_COMPLETED') {
        this.reload();
      }
    });
  }

  readonly priorities: Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
  readonly priorityLabel: Record<Priority, string> = {
    LOW: 'Thấp', MEDIUM: 'Trung bình', HIGH: 'Cao', URGENT: 'Khẩn cấp'
  };
  readonly recurrenceFreqs: RecurrenceFreq[] = ['DAILY', 'WEEKLY', 'MONTHLY'];
  readonly recurrenceLabel: Record<RecurrenceFreq, string> = {
    DAILY: 'Hằng ngày', WEEKLY: 'Hằng tuần', MONTHLY: 'Hằng tháng'
  };

  board: BoardDetail | null = null;
  categories: Category[] = [];
  labels: Label[] = [];
  loading = true;
  error: string | null = null;

  newTaskTitle: Record<number, string> = {};
  newColumnName = '';

  // filters (client-side on the already-loaded board)
  filterText = '';
  filterPriority: Priority | '' = '';
  filterCategoryId: number | null = null;
  filterLabelId: number | null = null;
  filterHideDone = false;
  editingColumnId: number | null = null;
  editingColumnName = '';

  // task detail modal
  editingTask: Task | null = null;
  form: TaskForm | null = null;
  subtasks: Subtask[] = [];
  newSubtaskTitle = '';
  attachments: Attachment[] = [];
  uploading = false;
  descPreview = false;

  // linked notes (in modal)
  taskNotes: Note[] = [];
  newNoteTitle = '';
  newNoteContent = '';

  // time tracking (in modal)
  taskTrackedSeconds = 0;
  taskTimerActive: TimeEntry | null = null;
  taskTimerElapsed = 0;
  private taskTicker?: ReturnType<typeof setInterval>;

  get renderedDescription(): string {
    return marked.parse(this.form?.description || '*Không có mô tả*', { async: false }) as string;
  }

  // category/label manager
  showManager = false;
  newCategory = { name: '', color: '#26a69a' };
  newLabel = { name: '', color: '#ff5252' };

  ngOnInit(): void {
    this.reload();
  }

  ngOnDestroy(): void {
    this.stopTaskTicker();
  }

  reload(): void {
    this.loading = true;
    this.loadMembers();
    this.boardService.listBoards().subscribe({
      next: (boards) => {
        const boardId = boards[0]?.id;
        if (!boardId) { this.loading = false; return; }
        forkJoin({
          detail: this.boardService.getDetail(boardId),
          categories: this.categoryService.list(),
          labels: this.labelService.list()
        }).subscribe({
          next: ({ detail, categories, labels }) => {
            this.board = detail;
            this.categories = categories;
            this.labels = labels;
            this.loading = false;
          },
          error: () => { this.error = 'Không tải được bảng'; this.loading = false; }
        });
      },
      error: () => { this.error = 'Không tải được bảng'; this.loading = false; }
    });
  }

  private loadMembers(): void {
    const wsId = this.workspaceService.currentId();
    if (wsId == null) { return; }
    this.workspaceService.members(wsId).subscribe({
      next: (m) => this.members = m,
      error: () => { /* non-fatal: assignee picker just stays empty */ }
    });
  }

  // ---------- assignee ----------
  memberOf(id: number | null | undefined): WorkspaceMember | undefined {
    return id == null ? undefined : this.members.find(m => m.userId === id);
  }

  assigneeName(id: number | null | undefined): string {
    const m = this.memberOf(id);
    return m ? (m.fullName || m.email || 'Thành viên') : '';
  }

  assigneeInitial(id: number | null | undefined): string {
    const m = this.memberOf(id);
    return (m?.fullName || m?.email || '?').charAt(0).toUpperCase();
  }

  /** Assign/unassign via the dedicated endpoint (MANAGER/OWNER). Updates the card chip in place. */
  changeAssignee(value: string): void {
    if (!this.editingTask) { return; }
    const assigneeId = value ? Number(value) : null;
    const task = this.editingTask;
    this.taskService.assign(task.id, assigneeId).subscribe({
      next: (updated) => { task.assigneeId = updated.assigneeId ?? null; },
      error: (err) => alert(err?.error?.detail ?? 'Không giao được việc')
    });
  }

  get dropListIds(): string[] {
    return (this.board?.columns ?? []).map(c => 'dl' + c.id);
  }

  // ---------- filtering ----------
  get isFiltering(): boolean {
    return !!this.filterText.trim() || this.filterPriority !== '' ||
      this.filterCategoryId !== null || this.filterLabelId !== null || this.filterHideDone;
  }

  /** Filtered view of a column's tasks. Returns the original array when no filter is active so
   *  drag-drop keeps mutating the real list; a new array (drag disabled) while filtering. */
  visibleTasks(col: BoardColumn): Task[] {
    if (!this.isFiltering) { return col.tasks; }
    const kw = this.filterText.trim().toLowerCase();
    return col.tasks.filter(t => {
      if (kw && !(`${t.title} ${t.description ?? ''}`.toLowerCase().includes(kw))) { return false; }
      if (this.filterPriority && t.priority !== this.filterPriority) { return false; }
      if (this.filterCategoryId !== null && t.categoryId !== this.filterCategoryId) { return false; }
      if (this.filterLabelId !== null && !t.labels.some(l => l.id === this.filterLabelId)) { return false; }
      if (this.filterHideDone && t.completed) { return false; }
      return true;
    });
  }

  clearFilters(): void {
    this.filterText = '';
    this.filterPriority = '';
    this.filterCategoryId = null;
    this.filterLabelId = null;
    this.filterHideDone = false;
  }

  // ---------- drag & drop ----------
  drop(event: CdkDragDrop<Task[]>): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(event.previousContainer.data, event.container.data,
        event.previousIndex, event.currentIndex);
    }
    const targetCol = this.board!.columns.find(c => c.tasks === event.container.data);
    const task = event.container.data[event.currentIndex];
    if (!targetCol || !task) { return; }
    task.columnId = targetCol.id;
    this.taskService.move(task.id, targetCol.id, event.currentIndex).subscribe({
      error: () => this.reload()
    });
  }

  // ---------- task quick add ----------
  addTask(column: BoardColumn): void {
    const title = (this.newTaskTitle[column.id] ?? '').trim();
    if (!title || !this.board) { return; }
    this.taskService.create({ boardId: this.board.id, columnId: column.id, title }).subscribe({
      next: (task) => { column.tasks.push(task); this.newTaskTitle[column.id] = ''; }
    });
  }

  // ---------- task detail ----------
  openTask(task: Task): void {
    this.editingTask = task;
    this.form = {
      title: task.title,
      description: task.description ?? '',
      priority: task.priority,
      dueDate: this.toLocalInput(task.dueDate),
      remindAt: this.toLocalInput(task.remindAt),
      recurrenceFreq: task.recurrenceFreq ?? '',
      recurrenceInterval: task.recurrenceInterval ?? 1,
      recurrenceUntil: this.toLocalInput(task.recurrenceUntil),
      categoryId: task.categoryId ?? null,
      labelIds: task.labels.map(l => l.id),
      completed: task.completed
    };
    this.subtasks = [];
    this.newSubtaskTitle = '';
    this.attachments = [];
    this.descPreview = false;
    this.subtaskService.list(task.id).subscribe({ next: (s) => this.subtasks = s });
    this.attachmentService.list(task.id).subscribe({ next: (a) => this.attachments = a });

    // linked notes
    this.taskNotes = [];
    this.newNoteTitle = '';
    this.newNoteContent = '';
    this.noteService.list(task.id).subscribe({ next: (n) => this.taskNotes = n });

    // time tracking
    this.stopTaskTicker();
    this.taskTrackedSeconds = task.trackedSeconds ?? 0;
    this.taskTimerActive = null;
    this.taskTimerElapsed = 0;
    this.timeService.loadActive().subscribe({
      next: (entry) => {
        if (entry && entry.taskId === task.id) {
          this.taskTimerActive = entry;
          this.startTaskTicker(entry.startedAt);
        }
      }
    });
  }

  closeTask(): void {
    this.stopTaskTicker();   // leaves any server-side timer running; only clears the local tick
    this.editingTask = null; this.form = null;
    this.subtasks = []; this.attachments = []; this.descPreview = false;
    this.taskNotes = []; this.newNoteTitle = ''; this.newNoteContent = '';
    this.taskTimerActive = null; this.taskTimerElapsed = 0;
  }

  // ---------- linked notes ----------
  addTaskNote(): void {
    const title = this.newNoteTitle.trim();
    if (!title || !this.editingTask) { return; }
    this.noteService.create({
      title,
      content: this.newNoteContent.trim() || null,
      taskId: this.editingTask.id
    }).subscribe({
      next: (n) => { this.taskNotes.unshift(n); this.newNoteTitle = ''; this.newNoteContent = ''; }
    });
  }

  deleteTaskNote(n: Note): void {
    if (!confirm(`Xoá ghi chú "${n.title}"?`)) { return; }
    this.noteService.delete(n.id).subscribe({
      next: () => { this.taskNotes = this.taskNotes.filter(x => x.id !== n.id); }
    });
  }

  // ---------- time tracking ----------
  startTaskTimer(): void {
    if (!this.editingTask || this.taskTimerActive) { return; }
    this.timeService.start(this.editingTask.id, 'STOPWATCH').subscribe({
      next: (entry) => { this.taskTimerActive = entry; this.startTaskTicker(entry.startedAt); }
    });
  }

  stopTaskTimer(): void {
    if (!this.taskTimerActive) { return; }
    const id = this.taskTimerActive.id;
    this.stopTaskTicker();
    this.taskTimerActive = null;
    this.timeService.stop(id).subscribe({
      next: () => {
        if (!this.editingTask) { return; }
        this.timeService.summary(this.editingTask.id).subscribe({
          next: (res) => {
            this.taskTrackedSeconds = res.totalSeconds;
            this.editingTask!.trackedSeconds = res.totalSeconds;
          }
        });
      }
    });
  }

  private startTaskTicker(startedAt: string): void {
    this.stopTaskTicker();
    const startMs = new Date(startedAt).getTime();
    const tick = () => { this.taskTimerElapsed = Math.max(0, Math.floor((Date.now() - startMs) / 1000)); };
    tick();
    this.taskTicker = setInterval(tick, 1000);
  }

  private stopTaskTicker(): void {
    if (this.taskTicker) { clearInterval(this.taskTicker); this.taskTicker = undefined; }
  }

  fmtDur(total: number): string {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) { return `${h}h ${m}m`; }
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }

  // ---------- attachments ----------
  uploadFile(input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (!file || !this.editingTask) { return; }
    this.uploading = true;
    this.attachmentService.upload(this.editingTask.id, file).subscribe({
      next: (a) => {
        this.attachments.unshift(a);
        this.uploading = false;
        input.value = '';
        if (this.editingTask) { this.editingTask.attachmentCount = this.attachments.length; }
      },
      error: () => { this.uploading = false; alert('Tải tệp thất bại (tối đa 10MB).'); }
    });
  }

  downloadAttachment(a: Attachment): void {
    this.attachmentService.download(a.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = a.filename;
        link.click();
        URL.revokeObjectURL(url);
      }
    });
  }

  deleteAttachment(a: Attachment): void {
    if (!confirm(`Xoá tệp "${a.filename}"?`)) { return; }
    this.attachmentService.delete(a.id).subscribe({
      next: () => {
        this.attachments = this.attachments.filter(x => x.id !== a.id);
        if (this.editingTask) { this.editingTask.attachmentCount = this.attachments.length; }
      }
    });
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) { return bytes + ' B'; }
    if (bytes < 1024 * 1024) { return (bytes / 1024).toFixed(1) + ' KB'; }
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }

  // ---------- subtasks (checklist) ----------
  get subtaskDone(): number { return this.subtasks.filter(s => s.completed).length; }
  get subtaskProgress(): number {
    return this.subtasks.length ? Math.round(this.subtaskDone / this.subtasks.length * 100) : 0;
  }

  addSubtask(): void {
    const title = this.newSubtaskTitle.trim();
    if (!title || !this.editingTask) { return; }
    this.subtaskService.create(this.editingTask.id, title).subscribe({
      next: (s) => { this.subtasks.push(s); this.newSubtaskTitle = ''; this.syncSubtaskCounts(); }
    });
  }

  toggleSubtask(s: Subtask): void {
    this.subtaskService.update(s.id, { completed: !s.completed }).subscribe({
      next: () => { s.completed = !s.completed; this.syncSubtaskCounts(); }
    });
  }

  deleteSubtask(s: Subtask): void {
    this.subtaskService.delete(s.id).subscribe({
      next: () => { this.subtasks = this.subtasks.filter(x => x.id !== s.id); this.syncSubtaskCounts(); }
    });
  }

  /** Keep the card badge (subtaskTotal/Done) in sync with edits made in the modal. */
  private syncSubtaskCounts(): void {
    if (!this.editingTask) { return; }
    this.editingTask.subtaskTotal = this.subtasks.length;
    this.editingTask.subtaskDone = this.subtaskDone;
  }

  toggleFormLabel(id: number): void {
    if (!this.form) { return; }
    const i = this.form.labelIds.indexOf(id);
    if (i >= 0) { this.form.labelIds.splice(i, 1); } else { this.form.labelIds.push(id); }
  }

  saveTask(): void {
    if (!this.editingTask || !this.form) { return; }
    const f = this.form;
    // A recurring task that flips to completed spawns a fresh instance server-side; reload so the new card shows.
    const spawnedRecurrence = !!f.recurrenceFreq && f.completed && !this.editingTask.completed;
    this.taskService.update(this.editingTask.id, {
      title: f.title.trim(),
      description: f.description || null,
      priority: f.priority,
      dueDate: f.dueDate ? new Date(f.dueDate).toISOString() : null,
      remindAt: f.remindAt ? new Date(f.remindAt).toISOString() : null,
      recurrenceFreq: f.recurrenceFreq || null,
      recurrenceInterval: f.recurrenceFreq ? Math.max(1, Number(f.recurrenceInterval) || 1) : null,
      recurrenceUntil: f.recurrenceFreq && f.recurrenceUntil ? new Date(f.recurrenceUntil).toISOString() : null,
      categoryId: f.categoryId,
      labelIds: f.labelIds,
      completed: f.completed
    }).subscribe({
      next: (updated) => {
        Object.assign(this.editingTask!, updated);
        this.closeTask();
        if (spawnedRecurrence) { this.reload(); }
      }
    });
  }

  deleteTask(): void {
    if (!this.editingTask) { return; }
    if (!confirm('Xoá công việc này?')) { return; }
    const task = this.editingTask;
    this.taskService.delete(task.id).subscribe({
      next: () => {
        const col = this.board?.columns.find(c => c.tasks.some(t => t.id === task.id));
        if (col) { col.tasks = col.tasks.filter(t => t.id !== task.id); }
        this.closeTask();
      }
    });
  }

  // ---------- columns ----------
  addColumn(): void {
    const name = this.newColumnName.trim();
    if (!name || !this.board) { return; }
    this.boardService.addColumn(this.board.id, name).subscribe({
      next: (col) => { this.board!.columns.push({ ...col, tasks: [] }); this.newColumnName = ''; }
    });
  }

  startRenameColumn(col: BoardColumn): void {
    this.editingColumnId = col.id;
    this.editingColumnName = col.name;
  }

  saveRenameColumn(col: BoardColumn): void {
    const name = this.editingColumnName.trim();
    this.editingColumnId = null;
    if (!name || name === col.name) { return; }
    this.boardService.renameColumn(col.id, name).subscribe({ next: () => { col.name = name; } });
  }

  deleteColumn(col: BoardColumn): void {
    if (!confirm(`Xoá cột "${col.name}" và toàn bộ công việc trong đó?`)) { return; }
    this.boardService.deleteColumn(col.id).subscribe({
      next: () => { this.board!.columns = this.board!.columns.filter(c => c.id !== col.id); }
    });
  }

  // ---------- category / label manager ----------
  addCategory(): void {
    const name = this.newCategory.name.trim();
    if (!name) { return; }
    this.categoryService.create({ name, color: this.newCategory.color }).subscribe({
      next: (c) => { this.categories.push(c); this.newCategory.name = ''; }
    });
  }

  deleteCategory(c: Category): void {
    this.categoryService.delete(c.id).subscribe({
      next: () => { this.categories = this.categories.filter(x => x.id !== c.id); }
    });
  }

  addLabel(): void {
    const name = this.newLabel.name.trim();
    if (!name) { return; }
    this.labelService.create({ name, color: this.newLabel.color }).subscribe({
      next: (l) => { this.labels.push(l); this.newLabel.name = ''; }
    });
  }

  deleteLabel(l: Label): void {
    this.labelService.delete(l.id).subscribe({
      next: () => { this.labels = this.labels.filter(x => x.id !== l.id); }
    });
  }

  // ---------- helpers ----------
  categoryOf(id: number | null | undefined): Category | undefined {
    return id == null ? undefined : this.categories.find(c => c.id === id);
  }

  private toLocalInput(iso: string | null | undefined): string {
    if (!iso) { return ''; }
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  dueLabel(iso: string | null | undefined): string {
    if (!iso) { return ''; }
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  trackCol = (_: number, c: BoardColumn) => c.id;
  trackTask = (_: number, t: Task) => t.id;
}
