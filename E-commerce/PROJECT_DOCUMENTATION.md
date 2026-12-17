# BuyPro E-Commerce Project Documentation

## 1. Project overview

BuyPro is a single-page e-commerce application with an Angular storefront and a Node.js/Express REST API backed by the existing MySQL database named `shopease`. Customers can browse products, manage a database-backed cart, place orders, and review order history. Administrators can review orders and update their order statuses.

The project is intended for local development with XAMPP MySQL. The API uses the database for application data; it does not use mock product or order responses in normal operation.

## 2. Features and application flow

### Customer flow

1. Browse the Home page or open Products.
2. Search the product catalog, filter by category/price, sort by available options, and open a product details page.
3. Register or sign in. The API returns a JWT that the Angular application keeps in memory.
4. Add products to the signed-in customer's cart. Cart contents are associated with that customer in MySQL.
5. Review the cart and submit customer/delivery details at checkout.
6. Choose `COD` or `ONLINE` demo checkout.
7. The API creates an order and order items in one transaction, returns the generated order ID, and clears the customer's cart after the transaction succeeds.
8. Review order details and status tracking at `/orders`.

### Administrator flow

1. Sign in with an account whose database role is `admin`.
2. Open `/admin/orders` to search and review orders.
3. Update an order to `Pending`, `Confirmed`, `Processing`, `Shipped`, `Delivered`, or `Cancelled`.
4. The new status is persisted and returned by subsequent customer/admin order requests.

Order status and payment status are separate fields. New COD orders are created with payment status `Pending`. The current API also initializes `ONLINE` orders as `Pending`; there is no payment processor or endpoint that captures payment or changes payment status.

## 3. Technologies and tools

- **Frontend:** Angular 19, TypeScript, Angular Router, reactive forms, RxJS, Angular signals, Bootstrap 5, Bootstrap Icons, SCSS.
- **Backend:** Node.js, Express 5, `mysql2/promise`.
- **Security and validation:** `bcryptjs` password hashing, JWT bearer authentication (`jsonwebtoken`), Helmet, CORS allow-list, server-side request validation.
- **Database:** MySQL/InnoDB, typically provided by XAMPP.
- **Tests:** Angular unit tests run through Karma/Jasmine in Chrome; API tests use Node's built-in test runner and an in-memory/fake MySQL adapter.
- **Build tooling:** Angular CLI and npm.

The npm package is internally named `shopease`; the customer-facing brand is BuyPro.

## 4. Project structure

```text
.
├── public/                         # Public brand assets and favicon
├── server/
│   ├── app.cjs                     # Express routes, auth, business logic
│   ├── db.cjs                      # MySQL pool and database-name guard
│   ├── http-error.cjs              # HTTP error type
│   ├── server.cjs                  # dotenv loading and API startup
│   ├── validation.cjs              # Request validation
│   ├── schema.sql                  # Non-destructive schema and sample products
│   ├── migrations/                 # Existing-order/payment migrations
│   └── server.test.cjs             # API tests
├── src/
│   ├── app/
│   │   ├── admin/orders/            # Administrator order management
│   │   ├── auth/                    # Login, registration, auth guards/service
│   │   ├── cart/                    # Cart UI and cart API integration
│   │   ├── checkout/                # Checkout UI and order API integration
│   │   ├── home/                    # Database-backed home page
│   │   ├── orders/                  # Customer order history/details
│   │   ├── products/                # Catalog, product details and API service
│   │   ├── shared/                  # Navbar, footer, toast and API configuration
│   │   ├── app.component.*          # Application shell
│   │   └── app.routes.ts            # Frontend routes and guards
│   ├── index.html                   # Document title and favicon link
│   └── styles.scss                  # Global theme styles
├── .env.example                     # Backend configuration template
├── angular.json                     # Angular CLI configuration
├── package.json                     # Dependencies and npm scripts
└── PROJECT_DOCUMENTATION.md
```

## 5. Frontend routes and behavior

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Home page with database-backed featured products/categories |
| `/products` | Public | Catalog search, filters, sorting and product grid |
| `/products/:productId` | Public | Product details and related products |
| `/login` | Public | Sign in |
| `/register` | Public | Create customer account |
| `/cart` | Authenticated | View/update/remove the current customer's cart |
| `/checkout` | Authenticated | Submit delivery details and place an order |
| `/orders` | Authenticated | View only the signed-in customer's orders |
| `/admin/orders` | Admin | Search orders and update order statuses |

The catalog search, category/price filters and sorting are applied in the frontend to products fetched from the API. “Newest” sorting uses descending product ID because the API does not expose a creation date. “Popular” cannot be ranked because the API does not expose popularity data.

The API base URL is currently a frontend source constant: `http://127.0.0.1:3000/api` in `src/app/shared/api-config.ts`. Change that constant if the API runs at a different address; Angular frontend API configuration is not read from `.env`.

## 6. Backend, authentication and business logic

- The API starts from `server/server.cjs`, loads `.env`, tests the MySQL connection, then listens on the configured host/port.
- Passwords are hashed with bcrypt before storage. Login/register return a signed JWT and public user fields; password hashes are never returned.
- Protected routes expect `Authorization: Bearer <token>`. Tokens expire after two hours.
- The Angular app stores the token in memory, not local storage. A page refresh requires the customer to sign in again.
- Every customer cart/order query uses the authenticated token's user ID. Customers cannot select another user's ID in the request to read another customer's orders.
- Admin routes require both authentication and the `admin` role claim.
- Order creation validates the delivery customer, product IDs, quantities and payment method. It loads current product prices from MySQL, calculates totals in integer cents, inserts the order/items in a transaction, and removes cart rows only after successful creation.
- Product deletion is a soft delete (`is_active = 0`) so historical order items retain their product relationship.
- Product amounts are stored as decimal numbers and formatted as INR in the UI. The API does not convert an original foreign-currency price; the numeric database value is treated as INR.
- API errors use a JSON object such as `{"message":"Product not found."}`.

### Validation highlights

- Registration: full name up to 80 chars; valid email up to 254 chars; valid mobile number; password 8–128 chars and must contain uppercase, lowercase, a digit, and a symbol.
- Product: name up to 120 chars, description up to 1000, category up to 80, HTTP(S) image URL, and price greater than zero and at most 1,000,000.
- Cart quantity: integer from 1 to 99.
- Order: 1–6 distinct products; each quantity from 1 to 99.
- Checkout phone and pincode are validated by the API in addition to the frontend forms.

## 7. REST API

Base URL for the local setup: `http://127.0.0.1:3000/api`.

For protected endpoints, include:

```http
Authorization: Bearer <token>
Content-Type: application/json
```

### Health

| Method | Endpoint | Access | Result |
| --- | --- | --- | --- |
| GET | `/health` | Public | Verifies API and MySQL availability |

Example:

```http
GET http://127.0.0.1:3000/api/health
```

Expected response:

```json
{"status":"ok","database":"connected"}
```

### Authentication

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |

Registration request:

```json
{
  "fullName": "Asha Kumar",
  "email": "asha@example.test",
  "mobile": "+919876543210",
  "password": "BuyProTest@123"
}
```

Login request:

```json
{
  "email": "asha@example.test",
  "password": "BuyProTest@123"
}
```

Successful registration returns HTTP `201`; login returns HTTP `200`. Both return:

```json
{
  "user": {
    "id": 1,
    "fullName": "Asha Kumar",
    "email": "asha@example.test",
    "mobile": "+919876543210",
    "role": "customer"
  },
  "token": "<signed JWT>"
}
```

### Products

| Method | Endpoint | Access | Result |
| --- | --- | --- | --- |
| GET | `/products` | Public | Active products ordered by ID |
| GET | `/products/:productId` | Public | One active product |
| POST | `/products` | Admin | Create a product; HTTP `201` |
| PUT | `/products/:productId` | Admin | Replace product fields |
| DELETE | `/products/:productId` | Admin | Soft-delete product; HTTP `204` |

Product JSON uses `image` for the HTTP(S) image URL:

```json
{
  "name": "Everyday Backpack",
  "description": "A lightweight everyday bag.",
  "price": 1499.00,
  "image": "https://example.test/backpack.jpg",
  "category": "Accessories"
}
```

The create response adds the generated `id`. Product reads return objects with `id`, `name`, `description`, `price`, `image`, and `category`.

### Cart

| Method | Endpoint | Access | Result |
| --- | --- | --- | --- |
| GET | `/cart` | User JWT | Current user's cart |
| POST | `/cart/items` | User JWT | Add quantity to a product; HTTP `201` |
| PUT | `/cart/items/:productId` | User JWT | Set an existing line's quantity |
| DELETE | `/cart/items/:productId` | User JWT | Remove an existing line |

Add request:

```json
{"productId":1,"quantity":2}
```

Update request:

```json
{"quantity":3}
```

Each successful cart operation returns a snapshot:

```json
{
  "items": [
    {
      "product": {
        "id": 1,
        "name": "Studio Wireless Headphones",
        "description": "Rich, balanced sound and all-day comfort for wherever life takes you.",
        "price": 89.99,
        "image": "https://example.test/headphones.jpg",
        "category": "Audio"
      },
      "quantity": 2,
      "lineTotal": 179.98
    }
  ],
  "itemCount": 2,
  "total": 179.98
}
```

Adding an existing product increases its quantity, capped at 99. Updating a product not already in the cart or removing a missing line returns `404`.

### Orders and checkout

| Method | Endpoint | Access | Result |
| --- | --- | --- | --- |
| POST | `/orders` | User JWT | Place an order; HTTP `201` |
| GET | `/orders` | User JWT | Current user's order history, newest first |

Create-order request:

```json
{
  "customer": {
    "name": "Asha Kumar",
    "email": "asha@example.test",
    "phone": "+919876543210",
    "address": "12 Example Road",
    "city": "Bengaluru",
    "pincode": "560001"
  },
  "items": [
    {"productId": 1, "quantity": 2}
  ],
  "paymentMethod": "COD"
}
```

`paymentMethod` accepts `COD` or `ONLINE`; if omitted, the API defaults it to `ONLINE`. Both currently create a `Pending` payment status. Example response:

```json
{
  "orderId": "BUYPRO-0123456789ABCDEF01234567",
  "itemCount": 2,
  "total": 179.98,
  "currency": "INR",
  "paymentMethod": "COD",
  "paymentStatus": "Pending",
  "status": "Pending"
}
```

The ID suffix is generated uniquely for the order. The server currently generates `BUYPRO-` IDs; order validation also accepts legacy `SHOP-` IDs.

Order history returns each order with `orderId`, `createdAt`, `status`, `paymentMethod`, `paymentStatus`, `itemCount`, `total`, `customerName`, `email`, a `customer` delivery object, and an `items` array. Each item includes `productId`, `name`, `image`, `price`, `quantity`, and `lineTotal`.

### Administrator orders

| Method | Endpoint | Access | Result |
| --- | --- | --- | --- |
| GET | `/admin/orders` | Admin JWT | All orders, newest first |
| PATCH | `/admin/orders/:orderId/status` | Admin JWT | Update order status |

Status update request:

```json
{"status":"Shipped"}
```

Allowed values: `Pending`, `Confirmed`, `Processing`, `Shipped`, `Delivered`, `Cancelled`.

Example response:

```json
{"orderId":"BUYPRO-0123456789ABCDEF01234567","status":"Shipped"}
```

## 8. MySQL schema and relationships

The API requires the existing database to be named exactly `shopease`. It refuses to connect to a differently named database. Schema setup uses `CREATE TABLE IF NOT EXISTS`; it does not drop tables.

| Table | Purpose and important columns |
| --- | --- |
| `users` | Customer/admin identity, unique email, password hash, role |
| `carts` | One cart row per user |
| `products` | Product catalog, numeric price, image URL, category, active flag |
| `cart_items` | Product/quantity lines keyed by `(user_id, product_id)` |
| `orders` | Order number, owner, copied delivery details, totals, order/payment statuses |
| `order_items` | Product and price snapshots for each order line |

Relationships and delete behavior:

- `users` 1 → 1 `carts`; deleting a user cascades to their cart.
- `users` 1 → many `cart_items`; `products` 1 → many `cart_items`.
- Cart item rows also reference the user's cart; deleting the cart removes its lines.
- `users` 1 → many `orders`; deleting a user with orders is restricted.
- `orders` 1 → many `order_items`; deleting an order cascades to its lines.
- `products` 1 → many `order_items`; product deletion is restricted by historical order lines. The API therefore uses a soft delete for products.

Important constraints include unique user email, unique cart per user, unique order number, valid cart quantities, and ENUM values for role, order status, payment method and payment status.

### Schema and migrations

- `server/schema.sql` creates missing tables, creates cart rows for existing users, and inserts six sample products with `INSERT IGNORE`.
- `server/migrations/001_order_payment_fields.sql` adds the COD/ONLINE payment method and Pending/Paid payment status columns if missing, and ensures the carts relation exists.
- `server/migrations/002_order_statuses.sql` converts legacy lowercase order statuses to the current title-case set.
- These scripts target the existing `shopease` database. Back up the database before applying schema changes to a production installation.

The schema does **not** contain a profile-image column. Registration/login do not return profile pictures, and there is no profile upload/update API.

## 9. Environment variables and configuration

Copy `.env.example` to `.env` in the project root and set local values:

| Variable | Example/default | Purpose |
| --- | --- | --- |
| `MYSQL_HOST` | `127.0.0.1` | XAMPP MySQL host |
| `MYSQL_PORT` | `3306` | MySQL port |
| `MYSQL_USER` | `root` | MySQL account |
| `MYSQL_PASSWORD` | empty in template | MySQL password |
| `MYSQL_DATABASE` | `shopease` | Must remain the existing database name |
| `JWT_SECRET` | Replace template value | Private signing secret, at least 32 characters |
| `PORT` | `3000` | Express listening port |
| `HOST` | `127.0.0.1` | Express bind address |
| `CLIENT_ORIGINS` | `http://localhost:4200,http://127.0.0.1:4200` | Comma-separated CORS allow-list |

Keep `.env` private and do not commit real passwords or JWT secrets. The API requires the four MySQL variables to be present, including `MYSQL_PASSWORD` (it may be an empty string for a local XAMPP instance configured without a password).

## 10. Installation and local setup

1. Install Node.js/npm and XAMPP. Start MySQL from the XAMPP control panel.
2. Confirm that the existing `shopease` database is present. Do not create a replacement database.
3. From the project root, install packages:

   ```powershell
   npm.cmd install
   ```

4. Copy `.env.example` to `.env` and set the local MySQL password and a private `JWT_SECRET`.
5. Apply the non-destructive schema to the existing database. Adjust the MySQL executable path/user for your XAMPP installation:

   ```powershell
   Get-Content .\server\schema.sql | C:\xampp\mysql\bin\mysql.exe -u root -p shopease
   ```

6. For an existing installation being upgraded, apply the migrations in order:

   ```powershell
   Get-Content .\server\migrations\001_order_payment_fields.sql | C:\xampp\mysql\bin\mysql.exe -u root -p shopease
   Get-Content .\server\migrations\002_order_statuses.sql | C:\xampp\mysql\bin\mysql.exe -u root -p shopease
   ```

7. Start the API in terminal 1:

   ```powershell
   npm.cmd run server
   ```

   It should report that the BuyPro Express API is listening at `http://127.0.0.1:3000`. Check `http://127.0.0.1:3000/api/health` for database connectivity.

8. Start Angular in terminal 2:

   ```powershell
   npm.cmd start
   ```

9. Open `http://localhost:4200` or `http://127.0.0.1:4200`. If using another origin, add it to `CLIENT_ORIGINS`, restart the API, and ensure the frontend API base URL matches the API address.

## 11. Test data

### Users

The schema does not insert a test user. Register one through the UI or `POST /api/auth/register`. Example test registration is shown in the Authentication section. Use a unique email address for each registration test.

To enable administrator-only APIs for a local test account:

```sql
UPDATE users
SET role = 'admin'
WHERE email = 'admin@example.test';
```

Sign in again after changing the role so the newly issued JWT contains the admin role. Do not promote users this way in a production environment without an authorization process.

### Products

The schema provides these sample product names when their IDs are available:

| ID | Name | Stored numeric price | Category |
| --- | --- | ---: | --- |
| 1 | Studio Wireless Headphones | 89.99 | Audio |
| 2 | Everyday Leather Tote | 74.00 | Accessories |
| 3 | Minimal Ceramic Watch | 129.50 | Accessories |
| 4 | Cloud Knit Sneakers | 68.00 | Footwear |
| 5 | Glow Desk Lamp | 52.00 | Home |
| 6 | Insulated Travel Bottle | 28.00 | Lifestyle |

The values are displayed as INR by the application; they are not converted from another currency. Existing product IDs/data can cause `INSERT IGNORE` to skip a sample row. Query `GET /api/products` and use an active returned product ID for tests.

### Cart

After signing in, use `POST /api/cart/items` with an active product ID and `quantity: 2`, then check `GET /api/cart`. The returned `itemCount`, line total, and total should reflect the current database price.

### Checkout and orders

Use the checkout payload in the Orders section with a valid active product ID. For COD, expect HTTP `201`, a unique order ID, `paymentMethod: "COD"`, `paymentStatus: "Pending"`, and `status: "Pending"`. The cart should be empty after successful order creation. `GET /api/orders` returns that order only for the authenticated owner.

## 12. End-to-end test checklist

1. Start XAMPP MySQL and verify the `shopease` database is reachable.
2. Start the API and confirm `/api/health` returns `{"status":"ok","database":"connected"}`.
3. Start Angular and open the storefront.
4. Register a new test user. Confirm success and that duplicate email registration is rejected.
5. Sign out, then sign in with that user. Confirm invalid credentials are rejected.
6. Open Products and confirm products are returned by the API. Search/filter/sort and open a product details route.
7. Add a product to the cart; confirm the cart badge and totals update. Update and remove a cart line.
8. Add a product, open Checkout, enter valid delivery information, select COD, and place the order.
9. Confirm the success response contains an order ID, COD method, Pending payment status and Pending order status.
10. Open Orders. Confirm the new order, item breakdown, INR amount, delivery details and status timeline are present.
11. Sign in as an admin and open `/admin/orders`. Confirm the order is visible and update its status.
12. Return to the customer account and confirm the new order status is visible while payment status remains separate.
13. Verify a customer cannot access admin endpoints and cannot view another customer's order history.
14. Optional: test `ONLINE` checkout. It is currently a demo order path; no card/payment provider is contacted and the payment status remains Pending.

Automated checks:

```powershell
npm.cmd run build
npm.cmd test -- --watch=false
npm.cmd run test:api
```

The API test suite uses a fake MySQL adapter and does not by itself verify the local XAMPP credentials or installed database state. Use the health check and the manual flow above for local integration verification.

## 13. Completed features

- Database-backed product listing and details, cart, checkout and order history.
- JWT-protected customer and administrator routes.
- COD order creation, unique order IDs, customer/delivery snapshots, and separate payment/order statuses.
- Admin order listing/search and status updates.
- Responsive BuyPro storefront, sticky navbar, shared footer, toast notifications, INR formatting, and product category/price/search features.
- Navbar profile display uses the authenticated user's name and can render an optional `profileImage` value if a session supplies one; otherwise it renders the user's initial.
- Non-destructive database schema and migrations, plus frontend/API test suites.

## 14. Known issues and limitations

- The current backend has no user profile-image database column, upload endpoint, or profile update API. Existing auth responses do not include `profileImage`; the navbar therefore uses an initial unless an auth session is extended to provide an image.
- There is no dedicated profile-edit/account-menu route. Sign-out and order navigation are the currently implemented account-related actions.
- `ONLINE` is not integrated with a payment gateway. No payment is captured and there is no API to mark an order Paid.
- The product API does not expose ratings, inventory, popularity, discounts, or creation-date sorting fields. “Newest” sorting uses product ID as a proxy; “Popular” cannot be truthfully ranked. The UI must not imply unavailable values are verified database attributes.
- The frontend API URL is hard-coded in `src/app/shared/api-config.ts`; it is not configured by a frontend environment variable.
- JWTs are held in memory and expire after two hours; refreshing the page requires signing in again.
- Sample products are inserted with `INSERT IGNORE`; they may not be inserted when their IDs conflict with existing data.
- The Angular production build currently succeeds with bundle/style budget warnings and Bootstrap selector-parser warnings. These are warnings, not build failures.

## 15. Suggested future improvements

- Add a real payment provider and verified payment-status callbacks before treating online checkout as paid.
- Add inventory/stock tracking and prevent orders from exceeding available stock.
- Add a profile model, protected profile read/update endpoints, image upload/storage policy, and profile editing UI.
- Add automated browser end-to-end tests against a dedicated test database.
- Add order cancellation/refund rules, shipment tracking integration, and email/SMS notifications.
- Add product ratings/reviews, popularity metrics, server-side pagination, and catalog query parameters.
- Move API URL configuration into Angular build environments and add deployment-specific configuration.
- Add CI checks for build, unit/API tests, dependency auditing, and database migration validation.
