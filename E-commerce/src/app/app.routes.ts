import { Routes } from '@angular/router';
import { LoginComponent } from './auth/login/login.component';
import { RegisterComponent } from './auth/register/register.component';
import { HomeComponent } from './home/home.component';
import { ProductListComponent } from './products/product-list/product-list.component';
import { ProductDetailsComponent } from './products/product-details/product-details.component';
import { CartComponent } from './cart/cart.component';
import { CheckoutComponent } from './checkout/checkout.component';
import { AdminOrdersComponent } from './admin/orders/admin-orders.component';
import { CustomerOrdersComponent } from './orders/orders.component';
import { adminGuard } from './auth/admin.guard';
import { authGuard } from './auth/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: HomeComponent, title: 'BuyPro | Thoughtful finds, everyday' },
  { path: 'login', component: LoginComponent, title: 'Sign in | BuyPro' },
  { path: 'register', component: RegisterComponent, title: 'Create account | BuyPro' },
  { path: 'products', component: ProductListComponent, title: 'Products | BuyPro' },
  { path: 'products/:productId', component: ProductDetailsComponent, title: 'Product details | BuyPro' },
  { path: 'orders', component: CustomerOrdersComponent, canActivate: [authGuard], title: 'Your orders | BuyPro' },
  { path: 'cart', component: CartComponent, canActivate: [authGuard], title: 'Your cart | BuyPro' },
  { path: 'checkout', component: CheckoutComponent, canActivate: [authGuard], title: 'Checkout | BuyPro' },
  { path: 'admin/orders', component: AdminOrdersComponent, canActivate: [adminGuard], title: 'Order management | BuyPro' },
  { path: '**', redirectTo: '' }
];
