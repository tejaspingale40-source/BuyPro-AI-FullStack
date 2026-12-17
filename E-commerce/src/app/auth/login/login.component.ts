import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { getApiErrorMessage } from '../../shared/api-error-message';
import { ToastService } from '../../shared/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly loginForm = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
    rememberMe: [false]
  });

  passwordVisible = false;
  isSubmitting = false;
  continueUrl = '/products';

  ngOnInit(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (returnUrl?.startsWith('/') && !returnUrl.startsWith('//')) {
      this.continueUrl = returnUrl;
    }

    try {
      const rememberedEmail = this.authService.getRememberedEmail();
      if (rememberedEmail) {
        this.loginForm.controls.email.setValue(rememberedEmail);
        this.loginForm.controls.rememberMe.setValue(true);
      }
    } catch {
      this.toast.warning('Remember Me is unavailable because browser storage could not be accessed.');
    }
  }

  hasError(controlName: 'email' | 'password', error: string): boolean {
    const control = this.loginForm.controls[controlName];
    return control.touched && control.hasError(error);
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.toast.warning('Enter a valid email address and password to sign in.');
      return;
    }

    const { email, password, rememberMe } = this.loginForm.getRawValue();
    this.isSubmitting = true;
    this.authService.login(email, password).subscribe({
      next: (session) => {
        this.authService.setSession(session);
        try {
          this.authService.setRememberedEmail(rememberMe ? email.trim() : null);
        } catch {
          this.toast.warning('Remember Me could not be saved in this browser.');
        }
        this.toast.success(`Welcome back, ${session.user.fullName.split(' ')[0]}!`);
        this.isSubmitting = false;
        void this.router.navigateByUrl(this.continueUrl);
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(getApiErrorMessage(error, 'Sign in'));
        this.isSubmitting = false;
      }
    });
  }

  onForgotPassword(): void {
    const emailControl = this.loginForm.controls.email;
    emailControl.markAsTouched();
    if (emailControl.invalid) {
      this.toast.warning('Enter a valid email address first.');
      return;
    }

    this.toast.info('Password reset is not available here. Please contact the store administrator.');
  }
}
