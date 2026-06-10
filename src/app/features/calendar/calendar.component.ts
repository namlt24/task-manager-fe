import { Component, OnInit, inject } from '@angular/core';
import { ReportService } from '../../core/services/report.service';
import { CalendarItem } from '../../core/models/report.model';
import { Priority } from '../../core/models/kanban.model';

interface Cell {
  date: Date;
  inMonth: boolean;
  isToday: boolean;
  items: CalendarItem[];
}

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [],
  templateUrl: './calendar.component.html',
  styleUrl: './calendar.component.scss'
})
export class CalendarComponent implements OnInit {
  private reportService = inject(ReportService);

  readonly weekDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  readonly monthNames = ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
    'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];
  readonly priorityColor: Record<Priority, string> = {
    LOW: '#90a4ae', MEDIUM: '#42a5f5', HIGH: '#ffa726', URGENT: '#ef5350'
  };

  year = new Date().getFullYear();
  month = new Date().getMonth();   // 0-based
  weeks: Cell[][] = [];
  loading = true;

  get monthLabel(): string { return `${this.monthNames[this.month]} ${this.year}`; }

  ngOnInit(): void { this.load(); }

  prevMonth(): void {
    this.month--; if (this.month < 0) { this.month = 11; this.year--; }
    this.load();
  }

  nextMonth(): void {
    this.month++; if (this.month > 11) { this.month = 0; this.year++; }
    this.load();
  }

  today(): void {
    const d = new Date(); this.year = d.getFullYear(); this.month = d.getMonth();
    this.load();
  }

  private load(): void {
    this.loading = true;
    const first = new Date(this.year, this.month, 1);
    const offset = (first.getDay() + 6) % 7;           // Monday-first
    const gridStart = new Date(this.year, this.month, 1 - offset);
    const gridEnd = new Date(gridStart); gridEnd.setDate(gridStart.getDate() + 42);

    this.reportService.calendar(gridStart.toISOString(), gridEnd.toISOString()).subscribe({
      next: (items) => { this.build(gridStart, items); this.loading = false; },
      error: () => { this.build(gridStart, []); this.loading = false; }
    });
  }

  private build(gridStart: Date, items: CalendarItem[]): void {
    const byDay = new Map<string, CalendarItem[]>();
    for (const it of items) {
      const key = this.dayKey(new Date(it.dueDate));
      (byDay.get(key) ?? byDay.set(key, []).get(key)!).push(it);
    }
    const todayKey = this.dayKey(new Date());
    this.weeks = [];
    for (let w = 0; w < 6; w++) {
      const row: Cell[] = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(gridStart);
        date.setDate(gridStart.getDate() + w * 7 + d);
        const key = this.dayKey(date);
        row.push({
          date,
          inMonth: date.getMonth() === this.month,
          isToday: key === todayKey,
          items: byDay.get(key) ?? []
        });
      }
      this.weeks.push(row);
    }
  }

  private dayKey(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  timeOf(iso: string): string {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}
