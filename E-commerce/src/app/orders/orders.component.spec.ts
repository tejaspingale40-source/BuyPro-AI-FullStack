import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from '../shared/api-config';
import { CustomerOrder } from '../checkout/order-api.service';
import { CustomerOrdersComponent } from './orders.component';

const ORDER: CustomerOrder = {
  orderId: 'BUYPRO-1234567890ABCDEF12345678',
  createdAt: '2026-11-27T09:30:00.000Z',
  status: 'Pending',
  itemCount: 2,
  total: 179.98,
  paymentMethod: 'COD',
  paymentStatus: 'Pending',
  customer: {
    name: 'Alex Morgan',
    email: 'alex@example.com',
    phone: '+14155552671',
    address: '123 Main Street',
    city: 'Springfield',
    pincode: '12345'
  },
  items: [{
    productId: 1,
    name: 'Studio Wireless Headphones',
    image: 'https://example.com/headphones.jpg',
    price: 89.99,
    quantity: 2,
    lineTotal: 179.98
  }]
};

describe('CustomerOrdersComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerOrdersComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).setSession({
      user: { id: 8, fullName: 'Alex Morgan', email: 'alex@example.com', mobile: '+14155552671', role: 'customer' },
      token: 'customer-token'
    });
  });

  afterEach(() => http.verify());

  it('loads the signed-in customer’s orders and expands complete COD tracking details', () => {
    const fixture = TestBed.createComponent(CustomerOrdersComponent);
    fixture.detectChanges();
    const request = http.expectOne(`${API_BASE_URL}/orders`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer customer-token');
    request.flush([ORDER]);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.order-card-heading h2')?.textContent).toContain(ORDER.orderId);
    expect(element.querySelector('.status-badge')?.textContent?.trim()).toBe('Pending');
    expect(element.querySelector('.order-heading-total strong')?.textContent?.trim()).toBe('₹179.98');

    (element.querySelector('.details-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('.order-details address')?.textContent).toContain('123 Main Street');
    expect(element.querySelector('.order-breakdown')?.textContent).toContain('₹89.99 × 2');
    expect(element.querySelector('.tracking-timeline')?.textContent).toContain('Pending');
    expect(element.querySelector('.payment-summary')?.textContent).toContain('Cash on Delivery');
  });

  it('shows an empty state when the customer has no database orders', () => {
    const fixture = TestBed.createComponent(CustomerOrdersComponent);
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/orders`).flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.orders-empty h2')?.textContent).toContain('No orders yet');
  });
});
