import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { CartSnapshot } from '../cart/cart-api.service';
import { CartService } from '../cart/cart.service';
import { Product } from '../products/product';
import { API_BASE_URL } from '../shared/api-config';
import { ToastService } from '../shared/toast.service';
import { CheckoutComponent } from './checkout.component';
import { CreateOrderRequest, CreateOrderResponse, OrderApiService } from './order-api.service';

const PRODUCT: Product = {
  id: 21,
  name: 'Database Headphones',
  description: 'Sound for daily listening.',
  price: 89.99,
  image: 'https://example.com/headphones.jpg',
  category: 'Audio'
};

const CART_WITH_TWO_ITEMS: CartSnapshot = {
  items: [{ product: PRODUCT, quantity: 2, lineTotal: 179.98 }],
  itemCount: 2,
  total: 179.98
};

describe('CheckoutComponent', () => {
  let orderApi: jasmine.SpyObj<OrderApiService>;
  let http: HttpTestingController;

  beforeEach(async () => {
    orderApi = jasmine.createSpyObj<OrderApiService>('OrderApiService', ['createOrder']);
    await TestBed.configureTestingModule({
      imports: [CheckoutComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: OrderApiService, useValue: orderApi }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).setSession({
      user: { id: 5, fullName: 'Alex Morgan', email: 'alex@example.com', mobile: '+14155552671', role: 'customer' },
      token: 'test-token'
    });
  });

  afterEach(() => http.verify());

  function loadCheckout(fixture: ComponentFixture<CheckoutComponent>): void {
    fixture.detectChanges();
    http.expectOne(`${API_BASE_URL}/cart`).flush(CART_WITH_TWO_ITEMS);
    fixture.detectChanges();
  }

  it('requires all customer fields before submitting', () => {
    const fixture = TestBed.createComponent(CheckoutComponent);
    loadCheckout(fixture);

    fixture.componentInstance.placeOrder();
    fixture.detectChanges();

    expect(fixture.componentInstance.checkoutForm.invalid).toBeTrue();
    expect(orderApi.createOrder).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelectorAll('.checkout-field-error').length).toBe(3);
  });

  it('validates email, phone, and pincode formats', () => {
    const fixture = TestBed.createComponent(CheckoutComponent);
    loadCheckout(fixture);
    fixture.componentInstance.checkoutForm.setValue({
      name: 'Alex Morgan',
      email: 'not-an-email',
      phone: '123',
      address: '123 Main Street',
      city: 'Springfield',
      pincode: '!',
      paymentMethod: 'ONLINE'
    });

    fixture.componentInstance.placeOrder();

    expect(fixture.componentInstance.checkoutForm.controls.email.hasError('email')).toBeTrue();
    expect(fixture.componentInstance.checkoutForm.controls.phone.hasError('pattern')).toBeTrue();
    expect(fixture.componentInstance.checkoutForm.controls.pincode.hasError('pattern')).toBeTrue();
    expect(orderApi.createOrder).not.toHaveBeenCalled();
  });

  it('saves COD, shows the server order details, and clears the cart on success', () => {
    const response: CreateOrderResponse = {
      orderId: 'SHOP-1234ABCD',
      itemCount: 2,
      total: 179.98,
      currency: 'INR',
      paymentMethod: 'COD',
      paymentStatus: 'Pending',
      status: 'Pending'
    };
    orderApi.createOrder.and.returnValue(of(response));
    const fixture = TestBed.createComponent(CheckoutComponent);
    loadCheckout(fixture);
    fixture.componentInstance.checkoutForm.setValue({
      name: 'Alex Morgan',
      email: 'alex@example.com',
      phone: '+14155552671',
      address: '123 Main Street',
      city: 'Springfield',
      pincode: '12345',
      paymentMethod: 'COD'
    });

    fixture.componentInstance.placeOrder();
    fixture.detectChanges();

    const expectedRequest: CreateOrderRequest = {
      customer: {
        name: 'Alex Morgan',
        email: 'alex@example.com',
        phone: '+14155552671',
        address: '123 Main Street',
        city: 'Springfield',
        pincode: '12345'
      },
      items: [{ productId: PRODUCT.id, quantity: 2 }],
      paymentMethod: 'COD'
    };
    expect(orderApi.createOrder).toHaveBeenCalledWith(expectedRequest);
    expect(fixture.nativeElement.querySelector('.order-id').textContent).toContain(response.orderId);
    expect(fixture.nativeElement.querySelector('.confirmation-summary').textContent).toContain('₹179.98');
    expect(fixture.nativeElement.querySelector('.confirmation-payment').textContent).toContain('Cash on Delivery');
    expect(fixture.nativeElement.querySelector('.confirmation-payment').textContent).toContain('Pending');
    expect(TestBed.inject(CartService).count()).toBe(0);
  });

  it('shows an explicit message without clearing the cart when order creation fails', () => {
    orderApi.createOrder.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const fixture = TestBed.createComponent(CheckoutComponent);
    loadCheckout(fixture);
    fixture.componentInstance.checkoutForm.setValue({
      name: 'Alex Morgan',
      email: 'alex@example.com',
      phone: '+14155552671',
      address: '123 Main Street',
      city: 'Springfield',
      pincode: '12345',
      paymentMethod: 'ONLINE'
    });

    fixture.componentInstance.placeOrder();

    expect(TestBed.inject(ToastService).toasts()[0].message).toContain('npm.cmd run server');
    expect(TestBed.inject(CartService).count()).toBe(2);
  });
});
