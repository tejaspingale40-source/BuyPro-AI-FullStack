import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'inr',
  standalone: true
})
export class InrCurrencyPipe implements PipeTransform {
  private readonly formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });

  transform(value: number | null | undefined): string {
    return value !== null && value !== undefined && Number.isFinite(value)
      ? this.formatter.format(value)
      : '';
  }
}
