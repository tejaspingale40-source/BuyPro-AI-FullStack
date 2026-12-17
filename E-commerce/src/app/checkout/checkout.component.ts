import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CartService } from '../cart/cart.service';
import { AuthService } from '../auth/auth.service';
import { getApiErrorMessage } from '../shared/api-error-message';
import { OrderApiService } from './order-api.service';
import { InrCurrencyPipe } from '../shared/inr-currency.pipe';
import { ToastService } from '../shared/toast.service';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [InrCurrencyPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss'
})
export class CheckoutComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly orderApi = inject(OrderApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  readonly cart = inject(CartService);

  readonly checkoutForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [
      Validators.required,
      Validators.pattern(/^(?=(?:\D*\d){7,15}\D*$)\+?[\d\s()-]+$/)
    ]],
    address: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]],
    city: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
    pincode: ['', [
      Validators.required,
      Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/)
    ]],
    paymentMethod: ['ONLINE' as 'ONLINE' | 'COD']
  });

  isSubmitting = false;
  isLoadingCart = true;
  errorMessage = '';
  orderId = '';
  confirmedItemCount = 0;
  confirmedTotal = 0;
  confirmedPaymentMethod: 'ONLINE' | 'COD' = 'ONLINE';
  confirmedPaymentStatus: 'Pending' | 'Paid' = 'Pending';

  ngOnInit(): void {
    const user = this.auth.currentUser();
    if (user) {
      this.checkoutForm.patchValue({
        name: user.fullName,
        email: user.email,
        phone: user.mobile
      });
    }

    this.loadCart();
  }

  loadCart(): void {
    this.isLoadingCart = true;
    this.errorMessage = '';
    this.cart.load().subscribe({
      next: () => {
        this.isLoadingCart = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.getErrorMessage(error);
        this.isLoadingCart = false;
      }
    });
  }

  hasError(controlName: keyof typeof this.checkoutForm.controls, error: string): boolean {
    const control = this.checkoutForm.controls[controlName];
    return control.touched && control.hasError(error);
  }

  placeOrder(): void {
    this.errorMessage = '';
    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      this.toast.warning('Complete the highlighted delivery details before placing your order.');
      return;
    }

    const items = this.cart.items();
    if (this.isLoadingCart) {
      return;
    }
    if (items.length === 0) {
      this.toast.warning('Your cart is empty. Add a product before placing an order.');
      return;
    }

    if (this.isSubmitting) {
      return;
    }

    this.isSubmitting = true;
    this.orderApi.createOrder({
      customer: {
        name: this.checkoutForm.controls.name.value,
        email: this.checkoutForm.controls.email.value,
        phone: this.checkoutForm.controls.phone.value,
        address: this.checkoutForm.controls.address.value,
        city: this.checkoutForm.controls.city.value,
        pincode: this.checkoutForm.controls.pincode.value
      },
      paymentMethod: this.checkoutForm.controls.paymentMethod.value,
      items: items.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity
      }))
    }).subscribe({
      next: (response) => {
        this.orderId = response.orderId;
        this.confirmedItemCount = response.itemCount;
        this.confirmedTotal = response.total;
        this.confirmedPaymentMethod = response.paymentMethod;
        this.confirmedPaymentStatus = response.paymentStatus;
        this.cart.clear();
        this.toast.success(`Order ${response.orderId} placed successfully.`);
        this.isSubmitting = false;
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(this.getErrorMessage(error));
        this.isSubmitting = false;
      }
    });
  }

  private getErrorMessage(error: HttpErrorResponse): string {
    return getApiErrorMessage(error, 'Saving your order');
  }
}
