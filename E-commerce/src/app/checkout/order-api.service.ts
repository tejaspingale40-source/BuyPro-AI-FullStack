import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from '../shared/api-config';

export interface CheckoutCustomer {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
}

export interface CreateOrderRequest {
  customer: CheckoutCustomer;
  items: Array<{ productId: number; quantity: number }>;
  paymentMethod: 'ONLINE' | 'COD';
}

export interface CreateOrderResponse {
  orderId: string;
  itemCount: number;
  total: number;
  currency: 'INR';
  paymentMethod: 'ONLINE' | 'COD';
  paymentStatus: 'Pending' | 'Paid';
  status: OrderStatus;
}

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled'
] as const;

export type OrderStatus = typeof ORDER_STATUSES[number];

export interface OrderCustomer {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
}

export interface OrderItem {
  productId: number;
  name: string;
  image: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface CustomerOrder {
  orderId: string;
  createdAt: string;
  status: OrderStatus;
  itemCount: number;
  total: number;
  paymentMethod: 'ONLINE' | 'COD';
  paymentStatus: 'Pending' | 'Paid';
  customer: OrderCustomer;
  items: OrderItem[];
}

export type AdminOrder = CustomerOrder;

@Injectable({ providedIn: 'root' })
export class OrderApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  createOrder(order: CreateOrderRequest): Observable<CreateOrderResponse> {
    return this.http.post<CreateOrderResponse>(`${API_BASE_URL}/orders`, order, { headers: this.authHeaders() });
  }

  getMyOrders(): Observable<CustomerOrder[]> {
    return this.http.get<CustomerOrder[]>(`${API_BASE_URL}/orders`, { headers: this.authHeaders() });
  }

  getAdminOrders(): Observable<AdminOrder[]> {
    return this.http.get<AdminOrder[]>(`${API_BASE_URL}/admin/orders`, { headers: this.authHeaders() });
  }

  updateAdminOrderStatus(orderId: string, status: OrderStatus): Observable<{ orderId: string; status: OrderStatus }> {
    return this.http.patch<{ orderId: string; status: OrderStatus }>(
      `${API_BASE_URL}/admin/orders/${encodeURIComponent(orderId)}/status`,
      { status },
      { headers: this.authHeaders() }
    );
  }

  private authHeaders(): HttpHeaders {
    const token = this.auth.getToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
