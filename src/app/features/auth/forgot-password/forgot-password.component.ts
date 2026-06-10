import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

const CODE_TTL_SECONDS = 60;

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss'
})
export class ForgotPasswordComponent implements OnDestroy {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);

  /** 'request' = nhập email để nhận mã; 'reset' = nhập mã + mật khẩu mới */
  phase = signal<'request' | 'reset'>('request');
  loading = signal(false);
  showPassword = signal(false);
  errorMessage = signal<string | null>(null);
  infoMessage = signal<string | null>(null);
  countdown = signal(0);

  togglePassword(): void {
    this.showPassword.update(v => !v);
  }

  private timerId: ReturnType<typeof setInterval> | null = null;

  emailForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]]
  });

  resetForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]]
  });

  // Mã đã hết hạn (hết đếm ngược) -> cho phép gửi lại
  get canResend(): boolean {
    return this.countdown() === 0 && !this.loading();
  }

  requestCode(): void {
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);

    this.authService.forgotPassword(this.emailForm.getRawValue().email).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.phase.set('reset');
        this.infoMessage.set(res.message ?? 'Mã xác nhận đã được gửi tới email của bạn.');
        this.startCountdown();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.detail ?? 'Không gửi được mã. Vui lòng thử lại.');
      }
    });
  }

  resend(): void {
    if (!this.canResend) {
      return;
    }
    this.resetForm.reset();
    this.requestCodeResend();
  }

  private requestCodeResend(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);

    this.authService.forgotPassword(this.emailForm.getRawValue().email).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.infoMessage.set(res.message ?? 'Đã gửi lại mã mới tới email của bạn.');
        this.startCountdown();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.detail ?? 'Không gửi lại được mã. Vui lòng thử lại.');
      }
    });
  }

  submitReset(): void {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.infoMessage.set(null);

    const { code, newPassword } = this.resetForm.getRawValue();
    this.authService.resetPassword({
      email: this.emailForm.getRawValue().email,
      code,
      newPassword
    }).subscribe({
      next: () => {
        this.stopCountdown();
        this.router.navigate(['/login'], {
          queryParams: { reset: 'success' }
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.detail ?? 'Đặt lại mật khẩu thất bại.');
      }
    });
  }

  private startCountdown(): void {
    this.stopCountdown();
    this.countdown.set(CODE_TTL_SECONDS);
    this.timerId = setInterval(() => {
      const next = this.countdown() - 1;
      this.countdown.set(next);
      if (next <= 0) {
        this.stopCountdown();
      }
    }, 1000);
  }

  private stopCountdown(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  ngOnDestroy(): void {
    this.stopCountdown();
  }
}
