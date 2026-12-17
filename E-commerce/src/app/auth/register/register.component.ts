import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { getApiErrorMessage } from '../../shared/api-error-message';
import { ToastService } from '../../shared/toast.service';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  return password === confirmPassword ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss'
})
export class RegisterComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly registerForm = this.formBuilder.nonNullable.group({
    fullName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    mobile: ['', [Validators.required, Validators.pattern(/^\+?[1-9]\d{9,14}$/)]],
    password: ['', [
      Validators.required,
      Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/)
    ]],
    confirmPassword: ['', Validators.required]
  }, { validators: passwordsMatch });

  passwordVisible = false;
  confirmPasswordVisible = false;
  isSubmitting = false;
  hasError(controlName: 'fullName' | 'email' | 'mobile' | 'password' | 'confirmPassword', error: string): boolean {
    const control = this.registerForm.controls[controlName];
    return control.touched && control.hasError(error);
  }

  get passwordMismatch(): boolean {
    return this.registerForm.hasError('passwordMismatch')
      && this.registerForm.controls.confirmPassword.touched;
  }

  togglePasswordVisibility(field: 'password' | 'confirmPassword'): void {
    if (field === 'password') {
      this.passwordVisible = !this.passwordVisible;
    } else {
      this.confirmPasswordVisible = !this.confirmPasswordVisible;
    }
  }

  onSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.toast.warning('Complete the highlighted fields before creating your account.');
      return;
    }

    const { fullName, email, mobile, password } = this.registerForm.getRawValue();
    this.isSubmitting = true;
    this.authService.register({ fullName, email: email.trim(), mobile, password }).subscribe({
      next: (session) => {
        this.authService.setSession(session);
        this.toast.success(`Welcome to BuyPro, ${session.user.fullName.split(' ')[0]}!`);
        this.isSubmitting = false;
        void this.router.navigateByUrl('/products');
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(getApiErrorMessage(error, 'Registration'));
        this.isSubmitting = false;
      }
    });
  }
}
