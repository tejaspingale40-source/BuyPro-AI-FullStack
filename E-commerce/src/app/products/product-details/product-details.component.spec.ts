import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { API_BASE_URL } from '../../shared/api-config';
import { Product } from '../product';
import { ProductDetailsComponent } from './product-details.component';

const PRODUCT: Product = {
  id: 21,
  name: 'Database Headphones',
  description: 'Sound for daily listening.',
  price: 89.99,
  image: 'https://example.com/headphones.jpg',
  category: 'Audio'
};

describe('ProductDetailsComponent', () => {
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductDetailsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ productId: '21' })) } }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => http.verify());

  it('loads one real product and its related products from the catalog API', () => {
    const fixture = TestBed.createComponent(ProductDetailsComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/products/21`).flush(PRODUCT);
    http.expectOne(`${API_BASE_URL}/products`).flush([PRODUCT]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#product-name').textContent).toContain(PRODUCT.name);
    expect(fixture.nativeElement.querySelector('.detail-description').textContent).toContain(PRODUCT.description);
  });

  it('adds the selected quantity to the authenticated cart using the existing API', () => {
    auth.setSession({
      user: { id: 5, fullName: 'Alex Morgan', email: 'alex@example.com', mobile: '+14155552671', role: 'customer' },
      token: 'test-token'
    });
    const fixture = TestBed.createComponent(ProductDetailsComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/products/21`).flush(PRODUCT);
    http.expectOne(`${API_BASE_URL}/cart`).flush({ items: [], itemCount: 0, total: 0 });
    http.expectOne(`${API_BASE_URL}/products`).flush([PRODUCT]);
    fixture.detectChanges();

    const quantity = fixture.nativeElement.querySelector('#product-quantity') as HTMLInputElement;
    quantity.value = '100';
    quantity.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(quantity.value).toBe('99');
    quantity.value = '3';
    quantity.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.detail-add-button') as HTMLButtonElement).click();

    const addRequest = http.expectOne(`${API_BASE_URL}/cart/items`);
    expect(addRequest.request.method).toBe('POST');
    expect(addRequest.request.body).toEqual({ productId: PRODUCT.id, quantity: 3 });
    addRequest.flush({
      items: [{ product: PRODUCT, quantity: 3, lineTotal: PRODUCT.price * 3 }],
      itemCount: 3,
      total: PRODUCT.price * 3
    });
  });
});
