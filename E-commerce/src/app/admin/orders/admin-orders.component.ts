import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { getApiErrorMessage } from '../../shared/api-error-message';
import { AdminOrder, ORDER_STATUSES, OrderApiService, OrderStatus } from '../../checkout/order-api.service';
import { InrCurrencyPipe } from '../../shared/inr-currency.pipe';
import { ToastService } from '../../shared/toast.service';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [DatePipe, InrCurrencyPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './admin-orders.component.html',
  styleUrl: './admin-orders.component.scss'
})
export class AdminOrdersComponent implements OnInit {
  private readonly orderApi = inject(OrderApiService);
  private readonly toast = inject(ToastService);
  readonly statuses = ORDER_STATUSES;
  readonly searchControl = new FormControl('', { nonNullable: true });
  orders: AdminOrder[] = [];
  statusDrafts: Record<string, OrderStatus> = {};
  expandedOrderId: string | null = null;
  updatingOrderId: string | null = null;
  isLoading = true;
  errorMessage = '';

  get filteredOrders(): AdminOrder[] {
    const query = this.searchControl.value.trim().toLowerCase();
    return query
      ? this.orders.filter((order) => [
        order.orderId,
        order.customer.name,
        order.customer.email,
        order.customer.phone,
        order.customer.address,
        order.customer.city,
        order.customer.pincode
      ].some((value) => value.toLowerCase().includes(query)))
      : this.orders;
  }

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.orderApi.getAdminOrders().subscribe({
      next: (orders) => {
        this.orders = orders;
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = getApiErrorMessage(error, 'Loading orders');
        this.isLoading = false;
      }
    });
  }

  setStatusDraft(orderId: string, value: string): void {
    if (this.isOrderStatus(value)) {
      this.statusDrafts = { ...this.statusDrafts, [orderId]: value };
    }
  }

  setStatusFromEvent(orderId: string, event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.setStatusDraft(orderId, event.target.value);
    }
  }

  saveStatus(order: AdminOrder): void {
    const status = this.statusDrafts[order.orderId];
    if (!status || this.updatingOrderId) {
      return;
    }

    this.updatingOrderId = order.orderId;
    this.orderApi.updateAdminOrderStatus(order.orderId, status).subscribe({
      next: (response) => {
        this.orders = this.orders.map((item) => item.orderId === response.orderId
          ? { ...item, status: response.status }
          : item);
        const remainingDrafts = { ...this.statusDrafts };
        delete remainingDrafts[order.orderId];
        this.statusDrafts = remainingDrafts;
        this.toast.success(`Order ${order.orderId} updated to ${response.status}.`);
        this.updatingOrderId = null;
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(getApiErrorMessage(error, 'Updating order status'));
        this.updatingOrderId = null;
      }
    });
  }

  toggleDetails(orderId: string): void {
    this.expandedOrderId = this.expandedOrderId === orderId ? null : orderId;
  }

  isExpanded(orderId: string): boolean {
    return this.expandedOrderId === orderId;
  }

  statusClass(status: OrderStatus): string {
    return `status-${status.toLowerCase()}`;
  }

  private isOrderStatus(value: string): value is OrderStatus {
    return this.statuses.some((status) => status === value);
  }
}
