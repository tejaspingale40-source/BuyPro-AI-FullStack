import { fakeAsync, tick } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  it('supports all notification types and suppresses duplicate active messages', fakeAsync(() => {
    const service = new ToastService();
    service.success('Saved.');
    service.success('Saved.');
    service.error('Failed.');
    service.warning('Check the form.');
    service.info('Updated.');

    expect(service.toasts().map((toast) => toast.type)).toEqual([
      'success',
      'error',
      'warning',
      'info'
    ]);

    tick(3500);
    expect(service.toasts().every((toast) => toast.leaving)).toBeTrue();
    tick(240);
    expect(service.toasts()).toEqual([]);
  }));
});
