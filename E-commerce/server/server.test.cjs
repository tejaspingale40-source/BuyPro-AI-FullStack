const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const jwt = require('jsonwebtoken');
const { createApp } = require('./app.cjs');

const users = [];
const orders = [];
const orderItems = [];
let nextUserId = 1;
let nextOrderId = 1;
let nextProductId = 3;
const products = new Map([
  [1, {
    id: 1,
    name: 'Studio Wireless Headphones',
    description: 'Studio headphones',
    price: '89.99',
    image: 'https://example.com/headphones.jpg',
    category: 'Audio',
    isActive: 1
  }],
  [2, {
    id: 2,
    name: 'Everyday Leather Tote',
    description: 'Leather tote',
    price: '74.00',
    image: 'https://example.com/tote.jpg',
    category: 'Accessories',
    isActive: 1
  }]
]);
const cartItems = new Map();
const jwtSecret = 'test-secret-with-more-than-thirty-two-characters';

const pool = {
  async execute(sql, values = []) {
    if (sql === 'SELECT 1') {
      return [[{ 1: 1 }], []];
    }
    if (sql.startsWith('SELECT id FROM users WHERE email = ?')) {
      return [users.filter((user) => user.email === values[0]).map(({ id }) => ({ id })), []];
    }
    if (sql.startsWith('INSERT INTO users')) {
      const [fullName, email, mobile, passwordHash, role] = values;
      const user = { id: nextUserId++, fullName, email, mobile, passwordHash, role };
      users.push(user);
      return [{ insertId: user.id }, []];
    }
    if (sql.startsWith('SELECT id, full_name AS fullName')) {
      const user = users.find((candidate) => candidate.email === values[0]);
      return [user ? [{ ...user, passwordHash: user.passwordHash }] : [], []];
    }
    if (sql.startsWith('SELECT id, name, description, price, image_url AS image, category FROM products WHERE is_active = 1 ORDER BY id')) {
      return [[...products.values()].filter((product) => product.isActive).map((product) => ({ ...product })), []];
    }
    if (sql.startsWith('SELECT id, name, description, price, image_url AS image, category FROM products WHERE id = ?')) {
      const product = products.get(values[0]);
      return [product && product.isActive ? [{ ...product }] : [], []];
    }
    if (sql.startsWith('INSERT INTO products')) {
      const [name, description, price, image, category] = values;
      const product = { id: nextProductId++, name, description, price, image, category, isActive: 1 };
      products.set(product.id, product);
      return [{ insertId: product.id }, []];
    }
    if (sql.startsWith('SELECT id FROM products WHERE id = ? AND is_active = 1')) {
      const product = products.get(values[0]);
      return [product && product.isActive ? [{ id: product.id }] : [], []];
    }
    if (sql.startsWith('INSERT IGNORE INTO carts')) {
      return [{ affectedRows: 1 }, []];
    }
    if (sql.startsWith('UPDATE products SET name')) {
      const [name, description, price, image, category, productId] = values;
      products.set(productId, { ...products.get(productId), name, description, price, image, category });
      return [{ affectedRows: 1 }, []];
    }
    if (sql.startsWith('UPDATE products SET is_active = 0')) {
      const product = products.get(values[0]);
      if (product && product.isActive) {
        product.isActive = 0;
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    }
    if (sql.startsWith('SELECT p.id, p.name')) {
      const rows = [...cartItems.values()]
        .filter((item) => item.userId === values[0])
        .map((item) => ({ ...products.get(item.productId), quantity: item.quantity }))
        .filter((item) => item.isActive)
        .map(({ id, name, description, price, image, category, quantity }) => ({
          id, name, description, price, image, category, quantity
        }));
      return [rows, []];
    }
    if (sql.startsWith('INSERT INTO cart_items')) {
      const [userId, productId, quantity] = values;
      const key = `${userId}:${productId}`;
      const existing = cartItems.get(key);
      cartItems.set(key, {
        userId,
        productId,
        quantity: Math.min((existing?.quantity || 0) + quantity, 99)
      });
      return [{ affectedRows: 1 }, []];
    }
    if (sql.startsWith('SELECT product_id FROM cart_items')) {
      const item = cartItems.get(`${values[0]}:${values[1]}`);
      return [item ? [{ product_id: item.productId }] : [], []];
    }
    if (sql.startsWith('UPDATE cart_items SET quantity')) {
      const [quantity, userId, productId] = values;
      const item = cartItems.get(`${userId}:${productId}`);
      if (item) {
        item.quantity = quantity;
      }
      return [{ affectedRows: item ? 1 : 0 }, []];
    }
    if (sql.startsWith('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?')) {
      return [{ affectedRows: cartItems.delete(`${values[0]}:${values[1]}`) ? 1 : 0 }, []];
    }
    if (sql.startsWith('UPDATE orders SET status = ? WHERE order_number = ?')) {
      const order = orders.find((candidate) => candidate.orderNumber === values[1]);
      if (order && order.status !== values[0]) {
        order.status = values[0];
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    }
    if (sql.startsWith('SELECT id FROM orders WHERE order_number = ?')) {
      const order = orders.find((candidate) => candidate.orderNumber === values[0]);
      return [order ? [{ id: order.id }] : [], []];
    }
    if (sql.startsWith('SELECT o.order_number AS orderId')) {
      const userOrders = values.length ? orders.filter((order) => order.userId === values[0]) : orders;
      const rows = userOrders.flatMap((order) => {
        const items = orderItems.filter((item) => item.orderId === order.id);
        return items.map((item) => ({
          orderId: order.orderNumber,
          createdAt: order.createdAt,
          status: order.status,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          itemCount: order.itemCount,
          total: order.total,
          customerName: order.customerName,
          email: order.email,
          phone: order.phone,
          address: order.address,
          city: order.city,
          pincode: order.pincode,
          productId: item.productId,
          productName: item.productName,
          productImage: products.get(item.productId)?.image,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          lineTotal: item.lineTotal
        }));
      });
      return [rows, []];
    }
    throw new Error(`Unexpected test query: ${sql}`);
  },
  async getConnection() {
    return {
      async beginTransaction() {},
      async execute(sql, values = []) {
        if (sql.startsWith('SELECT id, name, price FROM products')) {
          const selected = values.map((id) => products.get(id))
            .filter((product) => product && product.isActive);
          return [selected, []];
        }
        if (sql.startsWith('INSERT INTO orders')) {
          const [
            orderNumber, userId, customerName, email, phone, address, city, pincode, itemCount, total, status,
            paymentMethod, paymentStatus
          ] = values;
          const order = {
            id: nextOrderId++,
            orderNumber,
            userId,
            customerName,
            email,
            phone,
            address,
            city,
            pincode,
            itemCount,
            total,
            status,
            paymentMethod,
            paymentStatus,
            createdAt: new Date().toISOString()
          };
          orders.push(order);
          return [{ insertId: order.id }, []];
        }
        if (sql.startsWith('INSERT INTO order_items')) {
          for (let index = 0; index < values.length; index += 6) {
            const [orderId, productId, productName, unitPrice, quantity, lineTotal] = values.slice(index, index + 6);
            orderItems.push({ orderId, productId, productName, unitPrice, quantity, lineTotal });
          }
          return [{ affectedRows: values.length / 6 }, []];
        }
        if (sql.startsWith('DELETE FROM cart_items')) {
          for (const [key, item] of cartItems) {
            if (item.userId === values[0]) {
              cartItems.delete(key);
            }
          }
          return [{ affectedRows: 1 }, []];
        }
        throw new Error(`Unexpected test transaction query: ${sql}`);
      },
      async commit() {},
      async rollback() {},
      release() {}
    };
  }
};

const app = createApp({ pool, jwtSecret });
const server = app.listen(0, '127.0.0.1');
let baseUrl;
let accessToken;

before(async () => {
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

const registration = {
  fullName: 'Alex Morgan',
  email: 'alex@example.com',
  mobile: '+14155552671',
  password: 'StrongPass1!'
};

test('registers a user with a password hash and returns a JWT', async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(registration)
  });
  const result = await response.json();

  assert.equal(response.status, 201);
  assert.equal(result.user.email, registration.email);
  assert.equal(typeof result.token, 'string');
  assert.notEqual(users[0].passwordHash, registration.password);
  assert.equal(Object.hasOwn(result.user, 'passwordHash'), false);
  accessToken = result.token;
});

test('validates registration and rejects duplicate accounts', async () => {
  const weakPasswordResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...registration, email: 'other@example.com', password: 'weak' })
  });
  assert.equal(weakPasswordResponse.status, 400);

  const duplicateResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(registration)
  });
  assert.equal(duplicateResponse.status, 409);
});

test('authenticates registered users and protects private endpoints', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: registration.email, password: registration.password })
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.user.fullName, registration.fullName);
  assert.equal(typeof result.token, 'string');

  const unauthorized = await fetch(`${baseUrl}/api/cart`);
  assert.equal(unauthorized.status, 401);
  accessToken = result.token;
});

test('creates an order using canonical product prices', async () => {
  const response = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      customer: {
        name: 'Alex Morgan',
        email: 'alex@example.com',
        phone: '+14155552671',
        address: '123 Main Street',
        city: 'Springfield',
        pincode: '12345'
      },
      items: [{ productId: 1, quantity: 2 }]
    })
  });
  const result = await response.json();

  assert.equal(response.status, 201);
  assert.match(result.orderId, /^BUYPRO-[A-F0-9]{24}$/);
  assert.equal(result.itemCount, 2);
  assert.equal(result.total, 179.98);
  assert.equal(result.currency, 'INR');
  assert.equal(result.status, 'Pending');
  assert.equal(result.paymentMethod, 'ONLINE');
  assert.equal(result.paymentStatus, 'Pending');
});

test('places COD orders with pending payment and exposes them to administrators', async () => {
  const response = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      customer: {
        name: 'Alex Morgan',
        email: 'alex@example.com',
        phone: '+14155552671',
        address: '123 Main Street',
        city: 'Springfield',
        pincode: '12345'
      },
      items: [{ productId: 2, quantity: 1 }],
      paymentMethod: 'COD'
    })
  });
  const result = await response.json();

  assert.equal(response.status, 201);
  assert.equal(result.paymentMethod, 'COD');
  assert.equal(result.paymentStatus, 'Pending');
  assert.notEqual(result.orderId, orders[0].orderNumber);

  const adminToken = jwt.sign({ sub: '1', role: 'admin' }, jwtSecret, { expiresIn: '2h' });
  const adminResponse = await fetch(`${baseUrl}/api/admin/orders`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const adminOrders = await adminResponse.json();
  const codOrder = adminOrders.find((order) => order.orderId === result.orderId);

  assert.equal(adminResponse.status, 200);
  assert.equal(codOrder.paymentMethod, 'COD');
  assert.equal(codOrder.paymentStatus, 'Pending');
  assert.equal(codOrder.customerName, 'Alex Morgan');

  const customerResponse = await fetch(`${baseUrl}/api/admin/orders`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  assert.equal(customerResponse.status, 403);
});

test('returns only the authenticated user’s order history', async () => {
  const response = await fetch(`${baseUrl}/api/orders`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.length, 2);
  assert.equal(result[0].items[0].name, 'Studio Wireless Headphones');
  assert.equal(result[0].paymentMethod, 'ONLINE');
  assert.equal(result[0].status, 'Pending');
  assert.deepEqual(result[0].customer, {
    name: 'Alex Morgan',
    email: 'alex@example.com',
    phone: '+14155552671',
    address: '123 Main Street',
    city: 'Springfield',
    pincode: '12345'
  });
  assert.equal(result[0].items[0].image, 'https://example.com/headphones.jpg');

  const secondRegistration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Taylor Reed',
      email: 'taylor@example.com',
      mobile: '+14155552672',
      password: 'StrongPass2!'
    })
  });
  const secondSession = await secondRegistration.json();
  const secondOrders = await fetch(`${baseUrl}/api/orders`, {
    headers: { Authorization: `Bearer ${secondSession.token}` }
  });
  assert.deepEqual(await secondOrders.json(), []);
});

test('allows only administrators to update valid order statuses', async () => {
  const adminToken = jwt.sign({ sub: '1', role: 'admin' }, jwtSecret, { expiresIn: '2h' });
  const orderNumber = orders[0].orderNumber;
  const updateResponse = await fetch(`${baseUrl}/api/admin/orders/${orderNumber}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`
    },
    body: JSON.stringify({ status: 'Confirmed' })
  });
  assert.equal(updateResponse.status, 200);
  assert.deepEqual(await updateResponse.json(), { orderId: orderNumber, status: 'Confirmed' });

  const ownOrders = await fetch(`${baseUrl}/api/orders`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  assert.equal((await ownOrders.json())[0].status, 'Confirmed');

  const forbiddenResponse = await fetch(`${baseUrl}/api/admin/orders/${orderNumber}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({ status: 'Shipped' })
  });
  assert.equal(forbiddenResponse.status, 403);

  const invalidStatusResponse = await fetch(`${baseUrl}/api/admin/orders/${orderNumber}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`
    },
    body: JSON.stringify({ status: 'Returned' })
  });
  assert.equal(invalidStatusResponse.status, 400);
});

test('restricts product mutations to administrators', async () => {
  const response = await fetch(`${baseUrl}/api/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      name: 'A new product',
      description: 'A sample description',
      price: 20,
      image: 'https://example.com/product.jpg',
      category: 'Home'
    })
  });

  assert.equal(response.status, 403);
});

test('supports administrator product CRUD', async () => {
  const adminToken = jwt.sign({ sub: '1', role: 'admin' }, jwtSecret, { expiresIn: '2h' });
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${adminToken}`
  };
  const newProduct = {
    name: 'Desk Organizer',
    description: 'A tidy place for desk essentials.',
    price: 24.5,
    image: 'https://example.com/organizer.jpg',
    category: 'Home'
  };

  const createResponse = await fetch(`${baseUrl}/api/products`, {
    method: 'POST',
    headers,
    body: JSON.stringify(newProduct)
  });
  const created = await createResponse.json();
  assert.equal(createResponse.status, 201);
  assert.equal(created.name, newProduct.name);

  const readResponse = await fetch(`${baseUrl}/api/products/${created.id}`);
  assert.equal(readResponse.status, 200);

  const updateResponse = await fetch(`${baseUrl}/api/products/${created.id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ ...newProduct, name: 'Updated Desk Organizer' })
  });
  assert.equal(updateResponse.status, 200);
  assert.equal((await updateResponse.json()).name, 'Updated Desk Organizer');

  const deleteResponse = await fetch(`${baseUrl}/api/products/${created.id}`, {
    method: 'DELETE',
    headers
  });
  assert.equal(deleteResponse.status, 204);
  assert.equal((await fetch(`${baseUrl}/api/products/${created.id}`)).status, 404);
});

test('supports cart add, update, and remove for the signed-in user', async () => {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`
  };
  const addResponse = await fetch(`${baseUrl}/api/cart/items`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ productId: 1, quantity: 2 })
  });
  assert.equal(addResponse.status, 201);
  assert.equal((await addResponse.json()).itemCount, 2);

  const updateResponse = await fetch(`${baseUrl}/api/cart/items/1`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ quantity: 3 })
  });
  assert.equal(updateResponse.status, 200);
  assert.equal((await updateResponse.json()).total, 269.97);

  const removeResponse = await fetch(`${baseUrl}/api/cart/items/1`, {
    method: 'DELETE',
    headers
  });
  assert.equal(removeResponse.status, 200);
  assert.equal((await removeResponse.json()).itemCount, 0);
});
