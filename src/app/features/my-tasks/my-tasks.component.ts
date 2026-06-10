import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TaskService } from '../../core/services/task.service';
import { Priority, Task } from '../../core/models/kanban.model';

@Component({
  selector: 'app-my-tasks',
  standalone: true,
  imports: [],
  templateUrl: './my-tasks.component.html',
  styleUrl: './my-tasks.component.scss'
})
export class MyTasksComponent implements OnInit {
  private taskService = inject(TaskService);
  private router = inject(Router);

  readonly priorityLabel: Record<Priority, string> = {
    LOW: 'Thấp', MEDIUM: 'Trung bình', HIGH: 'Cao', URGENT: 'Khẩn cấp'
  };

  tasks: Task[] = [];
  loading = true;
  error: string | null = null;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.taskService.search({ assignee: 'me' }).subscribe({
      next: (t) => { this.tasks = t; this.loading = false; },
      error: () => { this.error = 'Không tải được công việc'; this.loading = false; }
    });
  }

  get pending(): Task[] { return this.tasks.filter(t => !t.completed); }
  get done(): Task[] { return this.tasks.filter(t => t.completed); }

  toggleDone(task: Task): void {
    this.taskService.update(task.id, {
      title: task.title,
      description: task.description ?? null,
      priority: task.priority,
      dueDate: task.dueDate ?? null,
      remindAt: task.remindAt ?? null,
      recurrenceFreq: task.recurrenceFreq ?? null,
      recurrenceInterval: task.recurrenceInterval ?? null,
      recurrenceUntil: task.recurrenceUntil ?? null,
      categoryId: task.categoryId ?? null,
      labelIds: task.labels.map(l => l.id),
      completed: !task.completed
    }).subscribe({
      next: (updated) => { Object.assign(task, updated); },
      error: () => alert('Không cập nhật được trạng thái')
    });
  }

  openBoard(): void {
    this.router.navigate(['/board']);
  }

  dueLabel(iso: string | null | undefined): string {
    if (!iso) { return ''; }
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  isOverdue(t: Task): boolean {
    return !t.completed && !!t.dueDate && new Date(t.dueDate).getTime() < Date.now();
  }

  trackTask = (_: number, t: Task) => t.id;
}
