import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getApiErrorMessage } from '../shared/api-error-message';
import { InrCurrencyPipe } from '../shared/inr-currency.pipe';
import { CustomerOrder, ORDER_STATUSES, OrderStatus, OrderApiService } from '../checkout/order-api.service';

@Component({
  selector: 'app-customer-orders',
  standalone: true,
  imports: [DatePipe, InrCurrencyPipe, RouterLink],
  templateUrl: './orders.component.html',
  styleUrl: './orders.component.scss'
})
export class CustomerOrdersComponent implements OnInit {
  private readonly orderApi = inject(OrderApiService);
  readonly statuses = ORDER_STATUSES;
  orders: CustomerOrder[] = [];
  expandedOrderId: string | null = null;
  isLoading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.orderApi.getMyOrders().subscribe({
      next: (orders) => {
        this.orders = orders;
        this.isLoading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = getApiErrorMessage(error, 'Loading your orders');
        this.isLoading = false;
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

  isComplete(order: CustomerOrder, status: OrderStatus): boolean {
    if (order.status === 'Cancelled' || status === 'Cancelled') {
      return false;
    }
    return this.statuses.indexOf(status) < this.statuses.indexOf(order.status);
  }

  isCurrent(order: CustomerOrder, status: OrderStatus): boolean {
    return order.status === status;
  }
}
