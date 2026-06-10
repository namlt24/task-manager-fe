// Dashboard — real statistics from the reporting API with an inline SVG productivity chart.
import { Component, OnInit, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { ReportService } from '../../core/services/report.service';
import { CategoryCount, DayStat, ReportSummary } from '../../core/models/report.model';
import { Priority } from '../../core/models/kanban.model';

interface Pt { x: number; y: number; }

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  private authService = inject(AuthService);
  private reportService = inject(ReportService);
  user = this.authService.currentUser;

  loading = true;
  summary: ReportSummary | null = null;
  days: DayStat[] = [];
  exporting = false;

  readonly priorities: Priority[] = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];
  readonly priorityLabel: Record<Priority, string> = {
    LOW: 'Thấp', MEDIUM: 'Trung bình', HIGH: 'Cao', URGENT: 'Khẩn cấp'
  };
  readonly priorityColor: Record<Priority, string> = {
    LOW: '#90a4ae', MEDIUM: '#42a5f5', HIGH: '#ffa726', URGENT: '#ef5350'
  };

  // ---- chart geometry ----
  readonly W = 720; readonly H = 240;
  createdLine = ''; completedLine = '';
  createdDots: Pt[] = []; completedDots: Pt[] = [];
  gridY: { y: number; label: string }[] = [];
  dayX: { x: number; label: string }[] = [];

  ngOnInit(): void {
    this.reportService.summary().subscribe({
      next: (s) => { this.summary = s; this.loading = false; },
      error: () => { this.loading = false; }
    });
    this.reportService.productivity(14).subscribe({
      next: (p) => { this.days = p.days; this.buildChart(); }
    });
  }

  private buildChart(): void {
    const padL = 34, padR = 16, padT = 16, padB = 28;
    const w = this.W - padL - padR;
    const h = this.H - padT - padB;
    const n = this.days.length;
    const max = Math.max(1, ...this.days.map(d => Math.max(d.created, d.completed)));
    const xAt = (i: number) => padL + (n <= 1 ? 0 : i * (w / (n - 1)));
    const yAt = (v: number) => padT + h - (v / max) * h;

    this.createdDots = this.days.map((d, i) => ({ x: xAt(i), y: yAt(d.created) }));
    this.completedDots = this.days.map((d, i) => ({ x: xAt(i), y: yAt(d.completed) }));
    this.createdLine = this.createdDots.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    this.completedLine = this.completedDots.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

    const steps = Math.min(max, 4);
    this.gridY = [];
    for (let i = 0; i <= steps; i++) {
      const v = Math.round((max / steps) * i);
      this.gridY.push({ y: yAt(v), label: String(v) });
    }
    // show ~7 x labels max
    const every = Math.ceil(n / 7);
    this.dayX = this.days.map((d, i) => ({ x: xAt(i), label: this.shortDate(d.date) }))
      .filter((_, i) => i % every === 0);
  }

  private shortDate(iso: string): string {
    const [, m, day] = iso.split('-');
    return `${day}/${m}`;
  }

  // ---- derived ----
  catBarWidth(c: CategoryCount): number {
    const max = Math.max(1, ...(this.summary?.byCategory ?? []).map(x => x.count));
    return Math.round((c.count / max) * 100);
  }

  priorityBarWidth(p: Priority): number {
    const vals = this.summary ? Object.values(this.summary.byPriority) : [0];
    const max = Math.max(1, ...vals);
    return Math.round(((this.summary?.byPriority[p] ?? 0) / max) * 100);
  }

  fmtHm(total: number): string {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    if (h > 0) { return `${h}h ${m}m`; }
    const s = total % 60;
    return m > 0 ? `${m}m` : `${s}s`;
  }

  exportCsv(): void {
    this.exporting = true;
    this.reportService.exportCsv().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `task-manager-export-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.exporting = false;
      },
      error: () => { this.exporting = false; }
    });
  }
}
