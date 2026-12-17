import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { CartSnapshot } from './cart-api.service';
import { CartComponent } from './cart.component';
import { CartService } from './cart.service';
import { API_BASE_URL } from '../shared/api-config';
import { Product } from '../products/product';

const PRODUCT: Product = {
  id: 21,
  name: 'Database Headphones',
  description: 'Sound for daily listening.',
  price: 89.99,
  image: 'https://example.com/headphones.jpg',
  category: 'Audio'
};

const EMPTY_CART: CartSnapshot = { items: [], itemCount: 0, total: 0 };
const TWO_ITEM_CART: CartSnapshot = {
  items: [{ product: PRODUCT, quantity: 2, lineTotal: 179.98 }],
  itemCount: 2,
  total: 179.98
};

describe('CartComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CartComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).setSession({
      user: { id: 5, fullName: 'Alex Morgan', email: 'alex@example.com', mobile: '+14155552671', role: 'customer' },
      token: 'test-token'
    });
  });

  afterEach(() => http.verify());

  it('shows an empty-cart message when the server cart is empty', () => {
    const fixture = TestBed.createComponent(CartComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/cart`).flush(EMPTY_CART);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.empty-cart h2').textContent).toContain('Your cart is waiting');
    expect(fixture.nativeElement.querySelector('.cart-layout')).toBeNull();
  });

  it('updates quantity and removes products through the API', () => {
    const fixture = TestBed.createComponent(CartComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/cart`).flush(TWO_ITEM_CART);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.cart-product-image')?.getAttribute('alt')).toBe(PRODUCT.name);
    expect(element.querySelector('.quantity-value')?.textContent?.trim()).toBe('2');
    expect(element.querySelector('.cart-grand-total')?.textContent?.trim()).toBe('₹179.98');

    (element.querySelector('.quantity-button[aria-label^="Decrease"]') as HTMLButtonElement).click();
    const updateRequest = http.expectOne(`${API_BASE_URL}/cart/items/${PRODUCT.id}`);
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual({ quantity: 1 });
    updateRequest.flush({
      items: [{ product: PRODUCT, quantity: 1, lineTotal: PRODUCT.price }],
      itemCount: 1,
      total: PRODUCT.price
    });
    fixture.detectChanges();
    expect(element.querySelector('.quantity-value')?.textContent?.trim()).toBe('1');
    expect(element.querySelector('.cart-grand-total')?.textContent?.trim()).toBe('₹89.99');

    (element.querySelector('.remove-item') as HTMLButtonElement).click();
    const removeRequest = http.expectOne(`${API_BASE_URL}/cart/items/${PRODUCT.id}`);
    expect(removeRequest.request.method).toBe('DELETE');
    removeRequest.flush(EMPTY_CART);
    fixture.detectChanges();
    expect(element.querySelector('.empty-cart')).toBeTruthy();
    expect(TestBed.inject(CartService).count()).toBe(0);
    expect(TestBed.inject(CartService).total()).toBe(0);
  });
});
