import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, of, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { CartApiService, CartSnapshot } from './cart-api.service';

export interface CartItem {
  product: CartSnapshot['items'][number]['product'];
  quantity: number;
  lineTotal: number;
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly api = inject(CartApiService);
  private readonly auth = inject(AuthService);
  private readonly cartItems = signal<CartItem[]>([]);
  readonly items = this.cartItems.asReadonly();
  readonly count = computed(() => this.cartItems().reduce((total, item) => total + item.quantity, 0));
  readonly total = computed(() => this.cartItems().reduce((total, item) => total + item.lineTotal, 0));

  load(): Observable<void> {
    if (!this.auth.getToken()) {
      this.clear();
      return of(undefined);
    }

    return this.api.getCart().pipe(
      tap((snapshot) => this.setSnapshot(snapshot)),
      map(() => undefined)
    );
  }

  add(productId: number, quantity = 1): Observable<void> {
    return this.api.addItem(productId, quantity).pipe(
      tap((snapshot) => this.setSnapshot(snapshot)),
      map(() => undefined)
    );
  }

  increaseQuantity(productId: number): Observable<void> {
    const item = this.cartItems().find((candidate) => candidate.product.id === productId);
    return item ? this.updateQuantity(productId, item.quantity + 1) : of(undefined);
  }

  decreaseQuantity(productId: number): Observable<void> {
    const item = this.cartItems().find((candidate) => candidate.product.id === productId);
    return item && item.quantity > 1
      ? this.updateQuantity(productId, item.quantity - 1)
      : of(undefined);
  }

  remove(productId: number): Observable<void> {
    return this.api.removeItem(productId).pipe(
      tap((snapshot) => this.setSnapshot(snapshot)),
      map(() => undefined)
    );
  }

  clear(): void {
    this.cartItems.set([]);
  }

  private updateQuantity(productId: number, quantity: number): Observable<void> {
    return this.api.updateItem(productId, quantity).pipe(
      tap((snapshot) => this.setSnapshot(snapshot)),
      map(() => undefined)
    );
  }

  private setSnapshot(snapshot: CartSnapshot): void {
    this.cartItems.set(snapshot.items);
  }
}
