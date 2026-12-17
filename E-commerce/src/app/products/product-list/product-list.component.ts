import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CartService } from '../../cart/cart.service';
import { AuthService } from '../../auth/auth.service';
import { getApiErrorMessage } from '../../shared/api-error-message';
import { Product } from '../product';
import { ProductApiService } from '../product-api.service';
import { InrCurrencyPipe } from '../../shared/inr-currency.pipe';
import { ToastService } from '../../shared/toast.service';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [InrCurrencyPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './product-list.component.html',
  styleUrl: './product-list.component.scss'
})
export class ProductListComponent implements OnInit {
  private readonly cart = inject(CartService);
  readonly auth = inject(AuthService);
  private readonly productApi = inject(ProductApiService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  products: Product[] = [];
  readonly searchControl = new FormControl('', { nonNullable: true });
  category = 'all';
  minPrice: number | null = null;
  maxPrice: number | null = null;
  sortOption: 'newest' | 'price-asc' | 'price-desc' | 'popular' = 'newest';
  visibleProductLimit = 12;
  isLoading = true;
  isAddingToCart = false;
  productsErrorMessage = '';

  ngOnInit(): void {
    this.category = this.route.snapshot.queryParamMap.get('category') ?? 'all';
    this.productApi.getProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.productsErrorMessage = getApiErrorMessage(error, 'Loading products');
        this.isLoading = false;
      }
    });

    if (this.auth.getToken()) {
      this.cart.load().subscribe({
        error: (error: HttpErrorResponse) => {
          this.toast.error(getApiErrorMessage(error, 'Loading your cart'));
        }
      });
    }
  }

  reloadProducts(): void {
    this.isLoading = true;
    this.productsErrorMessage = '';
    this.productApi.getProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.productsErrorMessage = getApiErrorMessage(error, 'Loading products');
        this.isLoading = false;
      }
    });
  }

  get filteredProducts(): Product[] {
    const query = this.searchControl.value.trim().toLowerCase();
    const filtered = this.products.filter((product) => {
      const matchesQuery = !query
        || `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(query);
      const matchesCategory = this.category === 'all' || product.category === this.category;
      const matchesMinimum = this.minPrice === null || product.price >= this.minPrice;
      const matchesMaximum = this.maxPrice === null || product.price <= this.maxPrice;
      return matchesQuery && matchesCategory && matchesMinimum && matchesMaximum;
    });

    switch (this.sortOption) {
      case 'price-asc':
        return filtered.sort((a, b) => a.price - b.price);
      case 'price-desc':
        return filtered.sort((a, b) => b.price - a.price);
      case 'newest':
        return filtered.sort((a, b) => b.id - a.id);
      default:
        return filtered;
    }
  }

  get visibleProducts(): Product[] {
    return this.filteredProducts.slice(0, this.visibleProductLimit);
  }

  get hasMoreProducts(): boolean {
    return this.visibleProductLimit < this.filteredProducts.length;
  }

  get categories(): string[] {
    return [...new Set(this.products.map((product) => product.category))].sort((a, b) => a.localeCompare(b));
  }

  setCategoryFromEvent(event: Event): void {
    this.category = (event.target as HTMLSelectElement).value;
    this.visibleProductLimit = 12;
  }

  setPriceFromEvent(event: Event, field: 'minPrice' | 'maxPrice'): void {
    const rawValue = (event.target as HTMLInputElement).value;
    const value = rawValue === '' ? null : Number(rawValue);
    this[field] = value !== null && Number.isFinite(value) && value >= 0 ? value : null;
    this.visibleProductLimit = 12;
  }

  setSortFromEvent(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value === 'newest' || value === 'price-asc' || value === 'price-desc') {
      this.sortOption = value;
    }
  }

  showMoreProducts(): void {
    this.visibleProductLimit += 12;
  }

  clearFilters(): void {
    this.searchControl.setValue('');
    this.category = 'all';
    this.minPrice = null;
    this.maxPrice = null;
    this.sortOption = 'newest';
    this.visibleProductLimit = 12;
  }

  addToCart(product: Product): void {
    if (!this.auth.getToken()) {
      this.toast.warning('Sign in or create an account to add products to your cart.');
      return;
    }
    if (this.isAddingToCart) {
      return;
    }

    this.isAddingToCart = true;
    this.cart.add(product.id).subscribe({
      next: () => {
        this.toast.success(`${product.name} added to your cart.`);
        this.isAddingToCart = false;
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(getApiErrorMessage(error, 'Adding this product to your cart'));
        this.isAddingToCart = false;
      }
    });
  }
}
