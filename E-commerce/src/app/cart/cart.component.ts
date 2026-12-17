import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { CartItem, CartService } from './cart.service';
import { getApiErrorMessage } from '../shared/api-error-message';
import { InrCurrencyPipe } from '../shared/inr-currency.pipe';
import { ToastService } from '../shared/toast.service';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [InrCurrencyPipe, RouterLink],
  templateUrl: './cart.component.html',
  styleUrl: './cart.component.scss'
})
export class CartComponent implements OnInit {
  readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);
  isLoading = true;
  isUpdating = false;
  errorMessage = '';

  ngOnInit(): void {
    this.loadCart();
  }

  loadCart(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.cart.load().subscribe({
      next: () => {
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = getApiErrorMessage(error, 'Loading your cart');
        this.isLoading = false;
      }
    });
  }

  changeQuantity(item: CartItem, change: -1 | 1): void {
    this.updateCart(change === 1
      ? this.cart.increaseQuantity(item.product.id)
      : this.cart.decreaseQuantity(item.product.id), 'Cart quantity updated.');
  }

  removeItem(productId: number): void {
    this.updateCart(this.cart.remove(productId), 'Product removed from your cart.');
  }

  private updateCart(request: Observable<void>, successMessage: string): void {
    if (this.isUpdating) {
      return;
    }

    this.errorMessage = '';
    this.isUpdating = true;
    request.subscribe({
      next: () => {
        this.toast.success(successMessage);
        this.isUpdating = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = getApiErrorMessage(error, 'Updating your cart');
        this.isUpdating = false;
      }
    });
  }
}
