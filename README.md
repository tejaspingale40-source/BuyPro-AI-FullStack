# 🛒 BuyPro – Full Stack E-Commerce Application

**BuyPro** is a full-stack, single-page E-Commerce web application built using Angular 19, Node.js, Express.js, and MySQL.

It provides a complete shopping workflow where customers can browse products, search and filter the catalog, manage their shopping cart, place orders, and track order history.

The application also includes an administrator panel for managing products and reviewing customer orders with status updates.

---

## 🚀 Key Features

### 👤 Customer Features
- User Registration and Login
- JWT-Based Authentication
- Browse Products and Categories
- Search Products
- Filter Products by Category and Price
- Sort Available Products
- Product Details and Related Products
- Add Products to Shopping Cart
- Update and Remove Cart Items
- Database-Backed Shopping Cart
- Checkout with Delivery Information
- Cash on Delivery (COD) Checkout
- Online Payment Demo Checkout
- Unique Order ID Generation
- Order History and Order Tracking
- Responsive User Interface

### 🛡️ Administrator Features
- Admin Authentication and Authorization
- Admin Dashboard for Order Management
- View All Customer Orders
- Search and Review Orders
- Update Order Status
- Product Creation and Editing
- Product Soft Deletion
- Database-Persisted Order Status Updates

### 📦 Order Management

Supported order statuses:

- Pending
- Confirmed
- Processing
- Shipped
- Delivered
- Cancelled

Payment statuses are maintained separately from order statuses.

**Payment methods:**
- COD
- ONLINE (Demo)

*Note: Online checkout is currently a demonstration flow. No real payment gateway or payment processing is integrated.*

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Angular 19, TypeScript |
| UI | HTML5, SCSS, Bootstrap 5 |
| Icons | Bootstrap Icons |
| Frontend Architecture | Angular Router, RxJS, Signals |
| Backend | Node.js, Express 5 |
| Database | MySQL |
| Database Driver | mysql2/promise |
| Authentication | JWT |
| Password Security | bcryptjs |
| API Security | Helmet, CORS |
| Validation | Server-side Request Validation |
| Testing | Karma, Jasmine, Node.js Test Runner |
| Development Tools | VS Code, npm, Angular CLI, XAMPP |
| Version Control | Git and GitHub |

---

## 🏗️ Application Architecture

```text
              CUSTOMER / ADMIN
                     |
                     |
              Angular 19 UI
                     |
              Angular Services
                     |
                REST API
                     |
             Node.js + Express
                     |
          Authentication & Validation
                     |
                 MySQL
                     |
       ---------------------------
       |       |       |         |
      Users  Products  Cart     Orders
```

The Angular frontend communicates with the Express REST API. The backend handles authentication, business logic, validation, and database operations.

All product, cart, and order data are managed through the MySQL database.

---

## 📂 Project Structure

```text
BuyPro/
│
├── public/
│   └── Brand Assets and Favicon
│
├── server/
│   ├── app.cjs
│   ├── db.cjs
│   ├── server.cjs
│   ├── http-error.cjs
│   ├── validation.cjs
│   ├── schema.sql
│   │
│   ├── migrations/
│   │   ├── 001_order_payment_fields.sql
│   │   └── 002_order_statuses.sql
│   │
│   └── server.test.cjs
│
├── src/
│   └── app/
│       ├── admin/
│       │   └── orders/
│       ├── auth/
│       ├── cart/
│       ├── checkout/
│       ├── home/
│       ├── orders/
│       ├── products/
│       └── shared/
│
├── .env.example
├── .gitignore
├── angular.json
├── package.json
├── PROJECT_DOCUMENTATION.md
└── README.md
```

---

## ⚙️ Installation and Setup

### 1. Prerequisites

Install the following:

- Node.js and npm
- Angular CLI
- XAMPP
- MySQL
- Visual Studio Code

### 2. Clone the Repository

```bash
git clone https://github.com/tejaspingale40-source/BuyPro.git
```

```bash
cd BuyPro
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure MySQL Database

Start Apache (if needed) and MySQL from XAMPP.

Open phpMyAdmin and verify that the existing database is named:

```sql
shopease
```

The application expects the existing `shopease` database. Do not create a replacement database.

### 5. Configure Environment Variables

Copy `.env.example` to `.env`.

Configure the following values:

```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_password
MYSQL_DATABASE=shopease

JWT_SECRET=your_private_secret_key

PORT=3000
HOST=127.0.0.1

CLIENT_ORIGINS=http://localhost:4200,http://127.0.0.1:4200
```

Keep your actual `.env` file private.

### 6. Initialize Database Schema

Run the schema using your XAMPP MySQL executable:

```powershell
Get-Content .\server\schema.sql | C:\xampp\mysql\bin\mysql.exe -u root -p shopease
```

For an existing installation that needs upgrades, run the migrations in order:

```powershell
Get-Content .\server\migrations\001_order_payment_fields.sql | C:\xampp\mysql\bin\mysql.exe -u root -p shopease
```

```powershell
Get-Content .\server\migrations\002_order_statuses.sql | C:\xampp\mysql\bin\mysql.exe -u root -p shopease
```

Back up your database before applying migrations.

### 7. Start Backend Server

```bash
npm run server
```

Backend API:

```text
http://127.0.0.1:3000
```

Health check:

```text
http://127.0.0.1:3000/api/health
```

### 8. Start Angular Frontend

Open another terminal:

```bash
npm start
```

Frontend URL:

```text
http://localhost:4200
```

---

## 🔗 REST API Endpoints

Base URL:

```text
http://127.0.0.1:3000/api
```

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | API and database health |
| POST | `/auth/register` | Register customer |
| POST | `/auth/login` | Customer login |
| GET | `/products` | Get products |
| GET | `/products/:productId` | Get product details |
| POST | `/products` | Create product (Admin) |
| PUT | `/products/:productId` | Update product (Admin) |
| DELETE | `/products/:productId` | Soft-delete product (Admin) |
| GET | `/cart` | Get customer cart |
| POST | `/cart/items` | Add cart item |
| PUT | `/cart/items/:productId` | Update cart quantity |
| DELETE | `/cart/items/:productId` | Remove cart item |
| POST | `/orders` | Place order |
| GET | `/orders` | Get customer order history |
| GET | `/admin/orders` | Get all orders (Admin) |
| PATCH | `/admin/orders/:orderId/status` | Update order status (Admin) |

Protected API endpoints require JWT Bearer authentication.

---

## 🔐 Security Implementation

- Password hashing using bcryptjs.
- JWT-based authentication.
- Role-based administrator authorization.
- Protected customer and admin routes.
- Server-side request validation.
- Helmet security headers.
- CORS origin allow-list.
- Database-backed customer-specific carts and orders.
- SQL transaction for order creation.
- Sensitive environment variables excluded from Git.

---

## 🗄️ Database Design

The project uses MySQL with InnoDB tables.

| Table | Purpose |
|---|---|
| users | Customer and administrator accounts |
| products | Product catalog |
| carts | Customer shopping carts |
| cart_items | Products and quantities in carts |
| orders | Customer order information |
| order_items | Order product and price details |

Order creation uses a database transaction to ensure that the order and its items are stored together.

---

## 🧪 Testing

Run Angular production build:

```bash
npm run build
```

Run Angular unit tests:

```bash
npm test -- --watch=false
```

Run backend API tests:

```bash
npm run test:api
```

The API test suite uses a fake MySQL adapter. Use the health endpoint and manual application workflow to verify actual MySQL integration.

---

## ⚠️ Current Limitations

- Online payment is a demo flow; no real payment gateway is integrated.
- Payment status remains Pending until payment processing is implemented.
- JWT tokens are stored in memory and expire after two hours.
- Refreshing the page requires signing in again.
- No profile image upload or profile-edit API is implemented.
- No inventory or stock management system.
- No product rating or review system.
- No verified popularity-based product ranking.
- The frontend API URL is currently configured in `src/app/shared/api-config.ts`.

---

## 🔮 Future Enhancements

- Real payment gateway integration.
- Product inventory and stock management.
- Customer profile management.
- Product ratings and reviews.
- Email and SMS order notifications.
- Shipment tracking.
- Advanced product recommendations.
- Automated browser end-to-end testing.
- Cloud deployment and production configuration.

---

## 👨‍💻 Developer

**Tejas Pingale**

B.Sc. Computer Science Student | Full Stack Developer

Interested in Full Stack Development, Backend Engineering, Database Management, and building real-world applications.

- GitHub: [tejaspingale40-source](https://github.com/tejaspingale40-source)

---

## ⭐ Project Highlights

- Full-stack application development.
- Angular frontend and Express REST API integration.
- MySQL database design and management.
- JWT authentication and role-based access control.
- Transaction-based order processing.
- Customer and administrator workflows.

**Built with Angular, Node.js, Express, and MySQL.**

*Learning, Building, and Improving Every Day! 🚀*
