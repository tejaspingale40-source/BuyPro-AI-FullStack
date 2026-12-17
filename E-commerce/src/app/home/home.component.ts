import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { CartService } from '../cart/cart.service';
import { getApiErrorMessage } from '../shared/api-error-message';
import { InrCurrencyPipe } from '../shared/inr-currency.pipe';
import { ToastService } from '../shared/toast.service';
import { Product } from '../products/product';
import { ProductApiService } from '../products/product-api.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [InrCurrencyPipe, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit {
  private readonly productApi = inject(ProductApiService);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  products: Product[] = [];
  isLoading = true;
  errorMessage = '';
  addingProductId: number | null = null;

  get categories(): string[] {
    return [...new Set(this.products.map((product) => product.category))].sort((a, b) => a.localeCompare(b));
  }

  get featuredProducts(): Product[] {
    return this.products.slice(0, 4);
  }

  get heroProduct(): Product | null {
    return this.products[0] ?? null;
  }

  ngOnInit(): void {
    this.loadProducts();
    if (this.auth.getToken()) {
      this.cart.load().subscribe({
        error: (error: HttpErrorResponse) => this.toast.error(getApiErrorMessage(error, 'Loading your cart'))
      });
    }
  }

  loadProducts(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.productApi.getProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = getApiErrorMessage(error, 'Loading products');
        this.isLoading = false;
      }
    });
  }

  addToCart(product: Product): void {
    if (!this.auth.getToken()) {
      this.toast.warning('Sign in or create an account to add products to your cart.');
      return;
    }
    if (this.addingProductId !== null) {
      return;
    }

    this.addingProductId = product.id;
    this.cart.add(product.id).subscribe({
      next: () => {
        this.toast.success(`${product.name} added to your cart.`);
        this.addingProductId = null;
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(getApiErrorMessage(error, 'Adding this product to your cart'));
        this.addingProductId = null;
      }
    });
  }
}
