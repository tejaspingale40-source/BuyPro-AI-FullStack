import { Component, inject } from '@angular/core';
import { ToastMessage, ToastService, ToastType } from './toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    <section class="toast-stack" aria-label="Notifications" aria-live="polite">
      @for (toast of notifications.toasts(); track toast.id) {
        <article class="toast-message"
          [class.toast-success]="toast.type === 'success'"
          [class.toast-error]="toast.type === 'error'"
          [class.toast-warning]="toast.type === 'warning'"
          [class.toast-info]="toast.type === 'info'"
          [class.leaving]="toast.leaving"
          [attr.role]="toast.type === 'error' ? 'alert' : 'status'">
          <i [class]="iconFor(toast.type)" aria-hidden="true"></i>
          <span>{{ toast.message }}</span>
          <button type="button" aria-label="Dismiss notification" (click)="notifications.dismiss(toast.id)">
            <i class="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </article>
      }
    </section>
  `,
  styleUrl: './toast-container.component.scss'
})
export class ToastContainerComponent {
  readonly notifications = inject(ToastService);

  iconFor(type: ToastType): string {
    const icons: Record<ToastType, string> = {
      success: 'bi bi-check-circle-fill',
      error: 'bi bi-exclamation-circle-fill',
      warning: 'bi bi-exclamation-triangle-fill',
      info: 'bi bi-info-circle-fill'
    };
    return icons[type];
  }
}
