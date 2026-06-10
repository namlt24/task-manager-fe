import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TaskService } from '../../core/services/task.service';
import { TimeEntryService } from '../../core/services/time-entry.service';
import { Task, TimeEntry, TimeEntrySource } from '../../core/models/kanban.model';

type Mode = 'POMODORO' | 'STOPWATCH';
type Phase = 'idle' | 'focus' | 'break';

@Component({
  selector: 'app-timer',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './timer.component.html',
  styleUrl: './timer.component.scss'
})
export class TimerComponent implements OnInit, OnDestroy {
  private taskService = inject(TaskService);
  private timeService = inject(TimeEntryService);

  mode: Mode = 'POMODORO';
  phase: Phase = 'idle';
  running = false;

  // pomodoro settings (minutes)
  focusMin = 25;
  breakMin = 5;

  tasks: Task[] = [];
  selectedTaskId: number | null = null;

  history: TimeEntry[] = [];
  todayTotal = 0;          // seconds logged today

  /** Server entry id for the current WORK session (focus / stopwatch). */
  private activeId: number | null = null;
  private startedAtMs = 0;  // wall-clock start of current segment (focus or break)
  elapsed = 0;              // seconds elapsed in current segment
  private ticker?: ReturnType<typeof setInterval>;

  // ---- circle geometry ----
  readonly R = 130;
  readonly C = 2 * Math.PI * 130;

  ngOnInit(): void {
    this.loadTasks();
    this.loadHistory();
    // Resume a session that was running before a refresh.
    this.timeService.loadActive().subscribe(entry => {
      if (entry) {
        this.mode = entry.source;
        this.phase = entry.source === 'POMODORO' ? 'focus' : 'focus';
        this.activeId = entry.id;
        this.selectedTaskId = entry.taskId ?? null;
        this.startedAtMs = new Date(entry.startedAt).getTime();
        this.running = true;
        this.startTicker();
      }
    });
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }

  ngOnDestroy(): void {
    this.stopTicker();
  }

  setMode(m: Mode): void {
    if (this.running) { return; }
    this.mode = m;
    this.phase = 'idle';
    this.elapsed = 0;
  }

  // ---- derived display ----
  get targetSeconds(): number {
    if (this.mode === 'STOPWATCH') { return 0; }
    return (this.phase === 'break' ? this.breakMin : this.focusMin) * 60;
  }

  /** Seconds shown on the dial: count-up for stopwatch, count-down for pomodoro. */
  get displaySeconds(): number {
    if (this.mode === 'STOPWATCH') { return this.elapsed; }
    return Math.max(0, this.targetSeconds - this.elapsed);
  }

  get progressOffset(): number {
    if (this.mode === 'STOPWATCH' || this.targetSeconds === 0) { return 0; }
    const frac = Math.min(1, this.elapsed / this.targetSeconds);
    return this.C * (1 - frac);
  }

  get phaseLabel(): string {
    if (this.mode === 'STOPWATCH') { return this.running ? 'Đang bấm giờ' : 'Bấm giờ'; }
    if (this.phase === 'focus') { return 'Tập trung'; }
    if (this.phase === 'break') { return 'Nghỉ ngơi'; }
    return 'Sẵn sàng';
  }

  get selectedTaskTitle(): string {
    const t = this.tasks.find(x => x.id === this.selectedTaskId);
    return t ? t.title : 'Không gắn công việc';
  }

  // ---- controls ----
  start(): void {
    if (this.running) { return; }
    const source: TimeEntrySource = this.mode;
    this.timeService.start(this.selectedTaskId, source).subscribe({
      next: (entry) => {
        this.activeId = entry.id;
        this.startedAtMs = new Date(entry.startedAt).getTime();
        this.phase = this.mode === 'POMODORO' ? 'focus' : 'focus';
        this.running = true;
        this.elapsed = 0;
        this.startTicker();
      }
    });
  }

  /** Stop & save the current work session. */
  stop(): void {
    this.stopTicker();
    const id = this.activeId;
    this.running = false;
    this.phase = 'idle';
    this.elapsed = 0;
    this.activeId = null;
    if (id != null) {
      this.timeService.stop(id).subscribe({ next: () => { this.loadHistory(); } });
    }
  }

  /** Skip the current break and return to idle (ready for next focus). */
  skipBreak(): void {
    this.stopTicker();
    this.phase = 'idle';
    this.running = false;
    this.elapsed = 0;
  }

  private startTicker(): void {
    this.stopTicker();
    this.tick();
    this.ticker = setInterval(() => this.tick(), 1000);
  }

  private stopTicker(): void {
    if (this.ticker) { clearInterval(this.ticker); this.ticker = undefined; }
  }

  private tick(): void {
    this.elapsed = Math.max(0, Math.floor((Date.now() - this.startedAtMs) / 1000));
    // Pomodoro focus finished -> log work, start break.
    if (this.mode === 'POMODORO' && this.phase === 'focus' && this.elapsed >= this.focusMin * 60) {
      this.completeFocus();
    } else if (this.mode === 'POMODORO' && this.phase === 'break' && this.elapsed >= this.breakMin * 60) {
      this.completeBreak();
    }
  }

  private completeFocus(): void {
    this.stopTicker();
    const id = this.activeId;
    this.activeId = null;
    if (id != null) {
      this.timeService.stop(id).subscribe({ next: () => this.loadHistory() });
    }
    this.notify('Hết giờ tập trung 🎉', 'Nghỉ ngơi một chút nào!');
    // start break (local only, not logged)
    this.phase = 'break';
    this.startedAtMs = Date.now();
    this.elapsed = 0;
    this.startTicker();
  }

  private completeBreak(): void {
    this.stopTicker();
    this.notify('Hết giờ nghỉ ⏰', 'Bắt đầu phiên tập trung tiếp theo nhé!');
    this.phase = 'idle';
    this.running = false;
    this.elapsed = 0;
  }

  private notify(title: string, body: string): void {
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    } catch { /* ignore */ }
    this.beep();
  }

  private beep(): void {
    try {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) { return; }
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = 880; osc.type = 'sine';
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.start(); osc.stop(ctx.currentTime + 0.6);
      setTimeout(() => ctx.close(), 800);
    } catch { /* ignore */ }
  }

  // ---- data ----
  private loadTasks(): void {
    this.taskService.search({ completed: false }).subscribe({ next: (t) => this.tasks = t });
  }

  private loadHistory(): void {
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    this.timeService.list({ from: startOfDay.toISOString() }).subscribe({
      next: (items) => {
        this.history = items;
        this.todayTotal = items.reduce((s, e) => s + (e.durationSeconds ?? 0), 0);
      }
    });
  }

  deleteEntry(e: TimeEntry): void {
    this.timeService.delete(e.id).subscribe({ next: () => this.loadHistory() });
  }

  taskTitle(taskId: number | null | undefined): string {
    if (taskId == null) { return 'Không gắn việc'; }
    const t = this.tasks.find(x => x.id === taskId);
    return t ? t.title : `#${taskId}`;
  }

  // ---- formatting ----
  fmt(total: number): string {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  fmtHm(total: number): string {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    if (h > 0) { return `${h}h ${m}m`; }
    const s = total % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }

  timeOf(iso: string): string {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}
