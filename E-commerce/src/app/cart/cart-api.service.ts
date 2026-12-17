import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from '../shared/api-config';
import { Product } from '../products/product';

export interface CartSnapshot {
  items: Array<{
    product: Product;
    quantity: number;
    lineTotal: number;
  }>;
  itemCount: number;
  total: number;
}

@Injectable({ providedIn: 'root' })
export class CartApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getCart(): Observable<CartSnapshot> {
    return this.http.get<CartSnapshot>(`${API_BASE_URL}/cart`, { headers: this.authHeaders() });
  }

  addItem(productId: number, quantity = 1): Observable<CartSnapshot> {
    return this.http.post<CartSnapshot>(
      `${API_BASE_URL}/cart/items`,
      { productId, quantity },
      { headers: this.authHeaders() }
    );
  }

  updateItem(productId: number, quantity: number): Observable<CartSnapshot> {
    return this.http.put<CartSnapshot>(
      `${API_BASE_URL}/cart/items/${productId}`,
      { quantity },
      { headers: this.authHeaders() }
    );
  }

  removeItem(productId: number): Observable<CartSnapshot> {
    return this.http.delete<CartSnapshot>(
      `${API_BASE_URL}/cart/items/${productId}`,
      { headers: this.authHeaders() }
    );
  }

  private authHeaders(): HttpHeaders {
    const token = this.auth.getToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
