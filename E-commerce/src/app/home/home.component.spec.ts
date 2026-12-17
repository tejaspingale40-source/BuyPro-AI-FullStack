import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '../shared/api-config';
import { Product } from '../products/product';
import { HomeComponent } from './home.component';

const PRODUCT: Product = {
  id: 21,
  name: 'Database Headphones',
  description: 'Sound for daily listening.',
  price: 89.99,
  image: 'https://example.com/headphones.jpg',
  category: 'Audio'
};

describe('HomeComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('renders database-backed categories and featured products on a distinct home page', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/products`).flush([PRODUCT]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('everyday shopping');
    expect(fixture.nativeElement.querySelector('.home-category-card').textContent).toContain('Audio');
    expect(fixture.nativeElement.querySelector('.home-product-name').textContent).toContain(PRODUCT.name);
    expect(fixture.nativeElement.querySelector('.products-page')).toBeNull();
  });
});
