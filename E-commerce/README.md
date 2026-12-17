# BuyPro

BuyPro is an Angular 19 storefront with a responsive catalog, cart, checkout, customer order history, and admin order management. Its REST API uses Node.js, Express, and the existing MySQL database. Passwords are hashed with bcrypt; protected endpoints use JWT bearer tokens.

## Configure MySQL

1. In XAMPP, start MySQL and ensure the existing `shopease` database is available. The setup scripts never create, drop, or replace a database/table.
2. In PowerShell, apply the schema and sample products to that existing database:

   ```powershell
   Get-Content .\server\schema.sql | C:\xampp\mysql\bin\mysql.exe -u your_mysql_user -p shopease
   ```

   For an existing installation, run `server/migrations/001_order_payment_fields.sql` and `server/migrations/002_order_statuses.sql`; both are safe to rerun and preserve existing order data.

3. Copy `.env.example` to `.env` and set your MySQL credentials plus a private `JWT_SECRET` of at least 32 characters. Keep `.env` local; it is ignored by Git.

## Run locally

Start the API and Angular app in separate terminals:

```powershell
npm.cmd install
npm.cmd run server
```

```powershell
npm.cmd start
```

Register or sign in, add products, then open the cart and choose **Proceed to checkout**. The access token is kept in memory and expires after two hours; sign in again after refreshing the app. Product prices retain their stored numeric values and are displayed as Indian rupees (INR).

Checkout supports online demo checkout and Cash on Delivery (COD). COD orders are saved with payment status `Pending`. Customers can review their own order history and tracking at `/orders`; admins can search all orders and update their status at `/admin/orders`. Payment status is separate from order status.

## REST endpoints

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/products` | Public |
| GET | `/api/products/:productId` | Public |
| POST | `/api/products` | Admin JWT |
| PUT | `/api/products/:productId` | Admin JWT |
| DELETE | `/api/products/:productId` | Admin JWT (soft delete) |
| GET | `/api/cart` | User JWT |
| POST | `/api/cart/items` | User JWT |
| PUT | `/api/cart/items/:productId` | User JWT |
| DELETE | `/api/cart/items/:productId` | User JWT |
| POST | `/api/orders` | User JWT |
| GET | `/api/orders` | User JWT |
| GET | `/api/admin/orders` | Admin JWT |
| PATCH | `/api/admin/orders/:orderId/status` | Admin JWT |

New accounts have the `customer` role. To grant product-management access, promote an account directly in MySQL, for example:

```sql
UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';
```

## Data and testing

All API data operations use MySQL. Checkout validates the cart and stores order/customer details, payment method/status, and product price snapshots inside a transaction. The catalog and cart use database-backed API data. No payment is collected by this demo.

```powershell
npm.cmd run build
npm.cmd test -- --watch=false
npm.cmd run test:api
```

The API tests use a fake MySQL adapter, so they do not require database credentials. For local API use, set `MYSQL_DATABASE=shopease` and the XAMPP MySQL credentials in `.env`, then apply `server/schema.sql` first. The API refuses to connect if another database is configured.
