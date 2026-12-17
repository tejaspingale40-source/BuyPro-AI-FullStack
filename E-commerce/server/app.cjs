const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { HttpError } = require('./http-error.cjs');
const {
  parseProductId,
  validateCartItem,
  validateCustomer,
  validateLogin,
  validateOrderNumber,
  validateOrderItems,
  validateOrderStatus,
  validatePaymentMethod,
  validateProduct,
  validateRegistration
} = require('./validation.cjs');

const asyncRoute = (handler) => (request, response, next) => {
  Promise.resolve(handler(request, response, next)).catch(next);
};

function toProduct(row) {
  return {
    id: Number(row.id),
    name: row.name,
    description: row.description,
    price: Number(row.price),
    image: row.image,
    category: row.category
  };
}

function mapOrders(rows) {
  const orders = new Map();
  for (const row of rows) {
    if (!orders.has(row.orderId)) {
      orders.set(row.orderId, {
        orderId: row.orderId,
        createdAt: row.createdAt,
        status: row.status,
        paymentMethod: row.paymentMethod,
        paymentStatus: row.paymentStatus,
        itemCount: Number(row.itemCount),
        total: Number(row.total),
        customerName: row.customerName,
        email: row.email,
        customer: {
          name: row.customerName,
          email: row.email,
          phone: row.phone,
          address: row.address,
          city: row.city,
          pincode: row.pincode
        },
        items: []
      });
    }
    if (row.productId !== null) {
      orders.get(row.orderId).items.push({
        productId: Number(row.productId),
        name: row.productName,
        image: row.productImage,
        price: Number(row.unitPrice),
        quantity: Number(row.quantity),
        lineTotal: Number(row.lineTotal)
      });
    }
  }
  return [...orders.values()];
}

function createApp({ pool, jwtSecret, passwordService = bcrypt, tokenService = jwt, corsOrigins } = {}) {
  if (!pool || typeof pool.execute !== 'function') {
    throw new Error('A MySQL connection pool is required.');
  }
  if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters.');
  }

  const app = express();
  const allowedOrigins = corsOrigins || (process.env.CLIENT_ORIGINS || 'http://localhost:4200,http://127.0.0.1:4200')
    .split(',').map((origin) => origin.trim()).filter(Boolean);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new HttpError(403, 'This origin is not allowed.'));
      }
    }
  }));
  app.use(express.json({ limit: '16kb' }));

  const requireAuth = (request, response, next) => {
    const authorization = request.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) {
      next(new HttpError(401, 'Sign in to access this resource.'));
      return;
    }

    try {
      const payload = tokenService.verify(token, jwtSecret);
      const userId = Number(payload.sub);
      if (!Number.isSafeInteger(userId) || userId <= 0
        || !['customer', 'admin'].includes(payload.role)) {
        throw new Error('Invalid token claims.');
      }
      request.user = { id: userId, role: payload.role };
      next();
    } catch {
      next(new HttpError(401, 'Your session is invalid or expired. Sign in again.'));
    }
  };

  const requireAdmin = (request, response, next) => {
    if (request.user.role !== 'admin') {
      next(new HttpError(403, 'Administrator access is required.'));
      return;
    }
    next();
  };

  const signToken = (user) => tokenService.sign(
    { sub: String(user.id), role: user.role },
    jwtSecret,
    { expiresIn: '2h' }
  );

  async function getCart(userId, executor = pool) {
    const [rows] = await executor.execute(
      `SELECT p.id, p.name, p.description, p.price, p.image_url AS image,
              p.category, ci.quantity
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = ? AND p.is_active = 1
       ORDER BY ci.created_at ASC`,
      [userId]
    );
    const items = rows.map((row) => ({
      product: toProduct(row),
      quantity: Number(row.quantity),
      lineTotal: Math.round(Number(row.price) * 100) * Number(row.quantity) / 100
    }));
    return {
      items,
      itemCount: items.reduce((total, item) => total + item.quantity, 0),
      total: items.reduce((total, item) => total + item.lineTotal, 0)
    };
  }

  app.get('/api/health', asyncRoute(async (request, response) => {
    await pool.execute('SELECT 1');
    response.json({ status: 'ok', database: 'connected' });
  }));

  app.post('/api/auth/register', asyncRoute(async (request, response) => {
    const registration = validateRegistration(request.body);
    const [existingUsers] = await pool.execute(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [registration.email]
    );
    if (existingUsers.length > 0) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    const passwordHash = await passwordService.hash(registration.password, 12);
    let result;
    try {
      [result] = await pool.execute(
        'INSERT INTO users (full_name, email, mobile, password_hash, role) VALUES (?, ?, ?, ?, ?)',
        [registration.fullName, registration.email, registration.mobile, passwordHash, 'customer']
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        throw new HttpError(409, 'An account with this email already exists.');
      }
      throw error;
    }

    const user = {
      id: Number(result.insertId),
      fullName: registration.fullName,
      email: registration.email,
      mobile: registration.mobile,
      role: 'customer'
    };
    response.status(201).json({ user, token: signToken(user) });
  }));

  app.post('/api/auth/login', asyncRoute(async (request, response) => {
    const credentials = validateLogin(request.body);
    const [users] = await pool.execute(
      'SELECT id, full_name AS fullName, email, mobile, password_hash AS passwordHash, role FROM users WHERE email = ? LIMIT 1',
      [credentials.email]
    );
    const user = users[0];
    if (!user || !(await passwordService.compare(credentials.password, user.passwordHash))) {
      throw new HttpError(401, 'Email or password is incorrect.');
    }

    const publicUser = {
      id: Number(user.id),
      fullName: user.fullName,
      email: user.email,
      mobile: user.mobile,
      role: user.role
    };
    response.json({ user: publicUser, token: signToken(publicUser) });
  }));

  app.get('/api/products', asyncRoute(async (request, response) => {
    const [rows] = await pool.execute(
      'SELECT id, name, description, price, image_url AS image, category FROM products WHERE is_active = 1 ORDER BY id'
    );
    response.json(rows.map(toProduct));
  }));

  app.get('/api/products/:productId', asyncRoute(async (request, response) => {
    const productId = parseProductId(request.params.productId);
    const [rows] = await pool.execute(
      'SELECT id, name, description, price, image_url AS image, category FROM products WHERE id = ? AND is_active = 1 LIMIT 1',
      [productId]
    );
    if (rows.length === 0) {
      throw new HttpError(404, 'Product not found.');
    }
    response.json(toProduct(rows[0]));
  }));

  app.post('/api/products', requireAuth, requireAdmin, asyncRoute(async (request, response) => {
    const product = validateProduct(request.body);
    const [result] = await pool.execute(
      'INSERT INTO products (name, description, price, image_url, category) VALUES (?, ?, ?, ?, ?)',
      [product.name, product.description, product.price, product.image, product.category]
    );
    response.status(201).json({ id: Number(result.insertId), ...product });
  }));

  app.put('/api/products/:productId', requireAuth, requireAdmin, asyncRoute(async (request, response) => {
    const productId = parseProductId(request.params.productId);
    const product = validateProduct(request.body);
    const [existing] = await pool.execute('SELECT id FROM products WHERE id = ? AND is_active = 1', [productId]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Product not found.');
    }

    await pool.execute(
      'UPDATE products SET name = ?, description = ?, price = ?, image_url = ?, category = ? WHERE id = ?',
      [product.name, product.description, product.price, product.image, product.category, productId]
    );
    response.json({ id: productId, ...product });
  }));

  app.delete('/api/products/:productId', requireAuth, requireAdmin, asyncRoute(async (request, response) => {
    const productId = parseProductId(request.params.productId);
    const [result] = await pool.execute(
      'UPDATE products SET is_active = 0 WHERE id = ? AND is_active = 1',
      [productId]
    );
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Product not found.');
    }
    response.status(204).end();
  }));

  app.get('/api/cart', requireAuth, asyncRoute(async (request, response) => {
    response.json(await getCart(request.user.id));
  }));

  app.post('/api/cart/items', requireAuth, asyncRoute(async (request, response) => {
    const { productId, quantity } = validateCartItem(request.body);
    const [products] = await pool.execute(
      'SELECT id FROM products WHERE id = ? AND is_active = 1',
      [productId]
    );
    if (products.length === 0) {
      throw new HttpError(404, 'Product not found.');
    }

    await pool.execute(
      'INSERT IGNORE INTO carts (user_id) VALUES (?)',
      [request.user.id]
    );
    await pool.execute(
      `INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + VALUES(quantity), 99)`,
      [request.user.id, productId, quantity]
    );
    response.status(201).json(await getCart(request.user.id));
  }));

  app.put('/api/cart/items/:productId', requireAuth, asyncRoute(async (request, response) => {
    const productId = parseProductId(request.params.productId);
    if (request.body?.quantity === undefined) {
      throw new HttpError(400, 'Quantity is required.');
    }
    const { quantity } = validateCartItem({ productId, quantity: request.body?.quantity });
    const [existing] = await pool.execute(
      'SELECT product_id FROM cart_items WHERE user_id = ? AND product_id = ?',
      [request.user.id, productId]
    );
    if (existing.length === 0) {
      throw new HttpError(404, 'Cart item not found.');
    }

    await pool.execute(
      'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?',
      [quantity, request.user.id, productId]
    );
    response.json(await getCart(request.user.id));
  }));

  app.delete('/api/cart/items/:productId', requireAuth, asyncRoute(async (request, response) => {
    const productId = parseProductId(request.params.productId);
    const [result] = await pool.execute(
      'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
      [request.user.id, productId]
    );
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Cart item not found.');
    }
    response.json(await getCart(request.user.id));
  }));

  app.post('/api/orders', requireAuth, asyncRoute(async (request, response) => {
    const customer = validateCustomer(request.body?.customer);
    const items = validateOrderItems(request.body?.items);
    const paymentMethod = validatePaymentMethod(request.body?.paymentMethod);
    const productIds = items.map((item) => item.productId);
    const connection = await pool.getConnection();
    let transactionStarted = false;

    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const placeholders = productIds.map(() => '?').join(', ');
      const [products] = await connection.execute(
        `SELECT id, name, price FROM products WHERE is_active = 1 AND id IN (${placeholders}) FOR UPDATE`,
        productIds
      );
      if (products.length !== productIds.length) {
        throw new HttpError(400, 'Order contains a product that is unavailable.');
      }

      const productById = new Map(products.map((product) => [Number(product.id), product]));
      const lines = items.map((item) => {
        const product = productById.get(item.productId);
        const unitPriceCents = Math.round(Number(product.price) * 100);
        return {
          productId: item.productId,
          name: product.name,
          unitPriceCents,
          quantity: item.quantity,
          lineTotalCents: unitPriceCents * item.quantity
        };
      });
      const itemCount = lines.reduce((total, item) => total + item.quantity, 0);
      const totalCents = lines.reduce((total, item) => total + item.lineTotalCents, 0);
      const total = totalCents / 100;
      const orderNumber = `BUYPRO-${randomUUID().replace(/-/g, '').slice(0, 24).toUpperCase()}`;
      const [orderResult] = await connection.execute(
        `INSERT INTO orders
          (order_number, user_id, customer_name, email, phone, address, city, pincode, item_count, total_amount, status, payment_method, payment_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderNumber, request.user.id, customer.name, customer.email, customer.phone,
          customer.address, customer.city, customer.pincode, itemCount, total, 'Pending',
          paymentMethod, 'Pending'
        ]
      );

      const linePlaceholders = lines.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
      const lineValues = lines.flatMap((item) => [
        orderResult.insertId,
        item.productId,
        item.name,
        item.unitPriceCents / 100,
        item.quantity,
        item.lineTotalCents / 100
      ]);
      await connection.execute(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
         VALUES ${linePlaceholders}`,
        lineValues
      );
      await connection.execute('DELETE FROM cart_items WHERE user_id = ?', [request.user.id]);
      await connection.commit();
      response.status(201).json({
        orderId: orderNumber,
        itemCount,
        total,
        currency: 'INR',
        paymentMethod,
        paymentStatus: 'Pending',
        status: 'Pending'
      });
    } catch (error) {
      if (transactionStarted) {
        await connection.rollback();
      }
      throw error;
    } finally {
      connection.release();
    }
  }));

  app.get('/api/orders', requireAuth, asyncRoute(async (request, response) => {
    const [rows] = await pool.execute(
      `SELECT o.order_number AS orderId, o.created_at AS createdAt, o.status,
              o.item_count AS itemCount, o.total_amount AS total,
              o.payment_method AS paymentMethod, o.payment_status AS paymentStatus,
              o.customer_name AS customerName, o.email, o.phone, o.address, o.city, o.pincode,
              oi.product_id AS productId, oi.product_name AS productName, p.image_url AS productImage,
              oi.unit_price AS unitPrice, oi.quantity, oi.line_total AS lineTotal
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE o.user_id = ?
       ORDER BY o.created_at DESC, o.id DESC, oi.id ASC`,
      [request.user.id]
    );
    response.json(mapOrders(rows));
  }));

  app.get('/api/admin/orders', requireAuth, requireAdmin, asyncRoute(async (request, response) => {
    const [rows] = await pool.execute(
      `SELECT o.order_number AS orderId, o.created_at AS createdAt, o.status,
              o.item_count AS itemCount, o.total_amount AS total,
              o.payment_method AS paymentMethod, o.payment_status AS paymentStatus,
              o.customer_name AS customerName, o.email, o.phone, o.address, o.city, o.pincode,
              oi.product_id AS productId, oi.product_name AS productName, p.image_url AS productImage,
              oi.unit_price AS unitPrice, oi.quantity, oi.line_total AS lineTotal
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN products p ON p.id = oi.product_id
       ORDER BY o.created_at DESC, o.id DESC, oi.id ASC`
    );
    response.json(mapOrders(rows));
  }));

  app.patch('/api/admin/orders/:orderId/status', requireAuth, requireAdmin, asyncRoute(async (request, response) => {
    const orderNumber = validateOrderNumber(request.params.orderId);
    const status = validateOrderStatus(request.body?.status);
    const [result] = await pool.execute(
      'UPDATE orders SET status = ? WHERE order_number = ?',
      [status, orderNumber]
    );
    if (result.affectedRows === 0) {
      const [orders] = await pool.execute(
        'SELECT id FROM orders WHERE order_number = ? LIMIT 1',
        [orderNumber]
      );
      if (orders.length === 0) {
        throw new HttpError(404, 'Order not found.');
      }
    }
    response.json({ orderId: orderNumber, status });
  }));

  app.use((request, response, next) => next(new HttpError(404, 'API endpoint not found.')));
  app.use((error, request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    const status = error instanceof HttpError
      ? error.status
      : Number.isInteger(error.status) && error.status >= 400 && error.status < 500
        ? error.status
        : 500;
    if (status >= 500) {
      console.error('BuyPro API error:', error);
    }
    response.status(status).json({
      message: status === 500 ? 'An unexpected server error occurred.' : error.message
    });
  });

  return app;
}

module.exports = { createApp };
