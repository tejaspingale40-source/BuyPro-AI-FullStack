import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { CartSnapshot } from '../../cart/cart-api.service';
import { CartService } from '../../cart/cart.service';
import { API_BASE_URL } from '../../shared/api-config';
import { ToastService } from '../../shared/toast.service';
import { Product } from '../product';
import { ProductListComponent } from './product-list.component';

const PRODUCT: Product = {
  id: 21,
  name: 'Database Headphones',
  description: 'Sound for daily listening.',
  price: 89.99,
  image: 'https://example.com/headphones.jpg',
  category: 'Audio'
};

const EMPTY_CART: CartSnapshot = { items: [], itemCount: 0, total: 0 };

describe('ProductListComponent', () => {
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductListComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => http.verify());

  it('loads products from the API and filters the database result', () => {
    const fixture = TestBed.createComponent(ProductListComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/products`).flush([PRODUCT]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.product-card').length).toBe(1);
    fixture.componentInstance.searchControl.setValue('headphones');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.product-name').textContent).toContain(PRODUCT.name);
    fixture.componentInstance.searchControl.setValue('unmatched');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.empty-search h3').textContent).toContain('No products found');
  });

  it('persists add-to-cart through the authenticated cart API', () => {
    auth.setSession({
      user: { id: 5, fullName: 'Alex Morgan', email: 'alex@example.com', mobile: '+14155552671', role: 'customer' },
      token: 'test-token'
    });
    const fixture = TestBed.createComponent(ProductListComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/products`).flush([PRODUCT]);
    http.expectOne(`${API_BASE_URL}/cart`).flush(EMPTY_CART);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.add-to-cart') as HTMLButtonElement).click();
    const addRequest = http.expectOne(`${API_BASE_URL}/cart/items`);
    expect(addRequest.request.method).toBe('POST');
    expect(addRequest.request.body).toEqual({ productId: PRODUCT.id, quantity: 1 });
    addRequest.flush({
      items: [{ product: PRODUCT, quantity: 1, lineTotal: PRODUCT.price }],
      itemCount: 1,
      total: PRODUCT.price
    });
    fixture.detectChanges();

    expect(TestBed.inject(CartService).count()).toBe(1);
    expect(TestBed.inject(ToastService).toasts()[0].message).toContain('added to your cart');
  });

  it('asks guests to sign in instead of keeping a local-only cart', () => {
    const fixture = TestBed.createComponent(ProductListComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/products`).flush([PRODUCT]);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.add-to-cart') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(TestBed.inject(ToastService).toasts()[0].type).toBe('warning');
    expect(TestBed.inject(ToastService).toasts()[0].message).toContain('Sign in');
    http.expectNone(`${API_BASE_URL}/cart/items`);
  });

  it('filters by category and price, and sorts by price', () => {
    const secondProduct: Product = {
      ...PRODUCT,
      id: 22,
      name: 'Leather Tote',
      price: 64,
      category: 'Accessories'
    };
    const fixture = TestBed.createComponent(ProductListComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/products`).flush([PRODUCT, secondProduct]);
    fixture.detectChanges();

    fixture.componentInstance.category = 'Accessories';
    fixture.componentInstance.minPrice = 60;
    fixture.componentInstance.maxPrice = 70;
    fixture.componentInstance.sortOption = 'price-asc';
    fixture.detectChanges();

    const productNames = fixture.nativeElement.querySelectorAll('.product-name') as NodeListOf<HTMLElement>;
    const names = Array.from({ length: productNames.length }, (_, index) =>
      productNames.item(index)?.textContent?.trim() ?? '');
    expect(names).toEqual(['Leather Tote']);
    expect(fixture.nativeElement.querySelector('.product-count').textContent).toContain('1 product');
  });
});
