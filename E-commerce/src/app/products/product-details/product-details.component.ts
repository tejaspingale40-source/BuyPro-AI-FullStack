import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { CartService } from '../../cart/cart.service';
import { getApiErrorMessage } from '../../shared/api-error-message';
import { InrCurrencyPipe } from '../../shared/inr-currency.pipe';
import { ToastService } from '../../shared/toast.service';
import { Product } from '../product';
import { ProductApiService } from '../product-api.service';

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [InrCurrencyPipe, RouterLink],
  templateUrl: './product-details.component.html',
  styleUrl: './product-details.component.scss'
})
export class ProductDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly productApi = inject(ProductApiService);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  product: Product | null = null;
  relatedProducts: Product[] = [];
  quantity = 1;
  isLoading = true;
  isAddingToCart = false;
  errorMessage = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const productId = Number(params.get('productId'));
      if (!Number.isSafeInteger(productId) || productId <= 0) {
        this.errorMessage = 'This product could not be found.';
        this.isLoading = false;
        return;
      }
      this.loadProduct(productId);
    });

    if (this.auth.getToken()) {
      this.cart.load().subscribe({
        error: (error: HttpErrorResponse) => this.toast.error(getApiErrorMessage(error, 'Loading your cart'))
      });
    }
  }

  setQuantity(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = Number(input.value);
    this.quantity = Number.isInteger(value) ? Math.min(99, Math.max(1, value)) : 1;
    input.value = String(this.quantity);
  }

  addToCart(): void {
    if (!this.product) {
      return;
    }
    if (!this.auth.getToken()) {
      this.toast.warning('Sign in or create an account to add products to your cart.');
      return;
    }
    if (this.isAddingToCart) {
      return;
    }

    this.isAddingToCart = true;
    this.cart.add(this.product.id, this.quantity).subscribe({
      next: () => {
        this.toast.success(`${this.product?.name} added to your cart.`);
        this.isAddingToCart = false;
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(getApiErrorMessage(error, 'Adding this product to your cart'));
        this.isAddingToCart = false;
      }
    });
  }

  private loadProduct(productId: number): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.product = null;
    this.relatedProducts = [];
    this.quantity = 1;
    this.productApi.getProduct(productId).subscribe({
      next: (product) => {
        this.product = product;
        this.isLoading = false;
        this.loadRelatedProducts(product);
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = getApiErrorMessage(error, 'Loading this product');
        this.isLoading = false;
      }
    });
  }

  private loadRelatedProducts(product: Product): void {
    this.productApi.getProducts().subscribe({
      next: (products) => {
        this.relatedProducts = products
          .filter((candidate) => candidate.id !== product.id && candidate.category === product.category)
          .slice(0, 4);
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(getApiErrorMessage(error, 'Loading related products'));
      }
    });
  }
}
