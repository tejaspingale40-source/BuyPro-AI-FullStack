import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: number;
  type: ToastType;
  message: string;
  leaving: boolean;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<ToastMessage[]>([]);
  private nextId = 0;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  success(message: string): void {
    this.show('success', message);
  }

  error(message: string): void {
    this.show('error', message);
  }

  warning(message: string): void {
    this.show('warning', message);
  }

  info(message: string): void {
    this.show('info', message);
  }

  dismiss(id: number): void {
    const toast = this.toasts().find((item) => item.id === id);
    if (!toast || toast.leaving) {
      return;
    }

    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
    }
    this.toasts.update((items) => items.map((item) => item.id === id ? { ...item, leaving: true } : item));
    this.timers.set(id, setTimeout(() => {
      this.toasts.update((items) => items.filter((item) => item.id !== id));
      this.timers.delete(id);
    }, 240));
  }

  private show(type: ToastType, message: string): void {
    const text = message.trim();
    if (!text || this.toasts().some((toast) => toast.type === type && toast.message === text && !toast.leaving)) {
      return;
    }

    const id = ++this.nextId;
    this.toasts.update((items) => [...items, { id, type, message: text, leaving: false }]);
    this.timers.set(id, setTimeout(() => this.dismiss(id), 3500));
  }
}
