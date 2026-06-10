import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  loading = signal(false);
  showPassword = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(
    this.route.snapshot.queryParamMap.get('reset') === 'success'
      ? 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.'
      : null
  );
  noticeMessage = signal<string | null>(
    this.route.snapshot.queryParamMap.get('expired') === '1'
      ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
      : null
  );

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  /** Raw returnUrl query param (or null) — forwarded to the register link so invites survive sign-up. */
  get returnUrlParam(): string | null {
    return this.route.snapshot.queryParamMap.get('returnUrl');
  }

  private returnUrl(): string {
    return this.returnUrlParam || '/dashboard';
  }

  togglePassword(): void {
    this.showPassword.update(v => !v);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.authService.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.returnUrl()),
      error: (err) => {
        this.errorMessage.set(err?.error?.detail ?? 'Đăng nhập thất bại');
        this.loading.set(false);
      }
    });
  }
}
