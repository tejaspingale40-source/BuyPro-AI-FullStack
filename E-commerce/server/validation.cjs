const { HttpError } = require('./http-error.cjs');

function requireObject(value, label = 'Request body') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, `${label} must be an object.`);
  }
  return value;
}

function requiredText(value, label, maximumLength) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maximumLength) {
    throw new HttpError(400, `${label} is required and must be ${maximumLength} characters or fewer.`);
  }
  return value.trim();
}

function validateEmail(value) {
  const email = requiredText(value, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  return email;
}

function validateStrongPassword(value, label = 'Password') {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128
    || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/.test(value)) {
    throw new HttpError(400, `${label} must be 8–128 characters and include uppercase, lowercase, a number, and a symbol.`);
  }
  return value;
}

function validateRegistration(value) {
  const body = requireObject(value);
  const fullName = requiredText(body.fullName, 'Full name', 80);
  if (!/\S/.test(fullName)) {
    throw new HttpError(400, 'Full name is required.');
  }

  const mobile = requiredText(body.mobile, 'Mobile number', 16);
  if (!/^\+?[1-9]\d{9,14}$/.test(mobile)) {
    throw new HttpError(400, 'Enter a valid mobile number.');
  }

  return {
    fullName,
    email: validateEmail(body.email),
    mobile,
    password: validateStrongPassword(body.password)
  };
}

function validateLogin(value) {
  const body = requireObject(value);
  if (typeof body.password !== 'string' || body.password.length === 0 || body.password.length > 128) {
    throw new HttpError(400, 'Password is required.');
  }
  return { email: validateEmail(body.email), password: body.password };
}

function validateCustomer(value) {
  const body = requireObject(value, 'Customer details');
  const customer = {
    name: requiredText(body.name, 'Name', 80),
    email: validateEmail(body.email),
    phone: requiredText(body.phone, 'Phone', 24),
    address: requiredText(body.address, 'Address', 200),
    city: requiredText(body.city, 'City', 80),
    pincode: requiredText(body.pincode, 'Pincode', 10)
  };

  if (!/^\+?[\d\s()-]{7,24}$/.test(customer.phone) || (customer.phone.match(/\d/g) || []).length < 7) {
    throw new HttpError(400, 'Enter a valid phone number.');
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/.test(customer.pincode)) {
    throw new HttpError(400, 'Enter a valid pincode.');
  }

  return customer;
}

function validateProduct(value) {
  const body = requireObject(value, 'Product');
  const name = requiredText(body.name, 'Product name', 120);
  const description = requiredText(body.description, 'Product description', 1000);
  const category = requiredText(body.category, 'Product category', 80);
  const image = requiredText(body.image, 'Product image URL', 2048);
  let imageUrl;
  try {
    imageUrl = new URL(image);
  } catch {
    throw new HttpError(400, 'Product image must be a valid HTTP or HTTPS URL.');
  }
  if (imageUrl.protocol !== 'http:' && imageUrl.protocol !== 'https:') {
    throw new HttpError(400, 'Product image must be a valid HTTP or HTTPS URL.');
  }

  const price = Number(body.price);
  if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
    throw new HttpError(400, 'Product price must be greater than zero and at most 1,000,000.');
  }

  let stockQuantity = null;
  if (body.stockQuantity !== undefined && body.stockQuantity !== null && body.stockQuantity !== '') {
    stockQuantity = Number(body.stockQuantity);
    if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000) {
      throw new HttpError(400, 'Stock quantity must be a whole number between 0 and 1,000,000.');
    }
  }

  return { name, description, category, image, price: Math.round(price * 100) / 100, stockQuantity };
}

function validateCategory(value) {
  const body = requireObject(value, 'Category');
  return { name: requiredText(body.name, 'Category name', 80) };
}

function validateAdminProfile(value) {
  const body = requireObject(value, 'Profile');
  const fullName = requiredText(body.fullName, 'Full name', 80);
  const mobile = requiredText(body.mobile, 'Mobile number', 16);
  if (!/^\+?[1-9]\d{9,14}$/.test(mobile)) {
    throw new HttpError(400, 'Enter a valid mobile number.');
  }
  return { fullName, mobile };
}

function validatePasswordChange(value) {
  const body = requireObject(value, 'Password change');
  if (typeof body.currentPassword !== 'string' || body.currentPassword.length === 0
    || body.currentPassword.length > 128) {
    throw new HttpError(400, 'Current password is required.');
  }
  return {
    currentPassword: body.currentPassword,
    newPassword: validateStrongPassword(body.newPassword, 'New password')
  };
}

function parseCategoryId(value) {
  const categoryId = Number(value);
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
    throw new HttpError(400, 'Category ID must be a positive integer.');
  }
  return categoryId;
}

function parseProductId(value) {
  const productId = Number(value);
  if (!Number.isSafeInteger(productId) || productId <= 0) {
    throw new HttpError(400, 'Product ID must be a positive integer.');
  }
  return productId;
}

function validateCartItem(value) {
  const body = requireObject(value);
  const productId = parseProductId(body.productId);
  const quantity = body.quantity === undefined ? 1 : Number(body.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    throw new HttpError(400, 'Quantity must be an integer between 1 and 99.');
  }
  return { productId, quantity };
}

function validateOrderItems(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 6) {
    throw new HttpError(400, 'Order must include between one and six products.');
  }

  const seen = new Set();
  return value.map((item) => {
    const validatedItem = validateCartItem(item);
    if (seen.has(validatedItem.productId)) {
      throw new HttpError(400, 'Order items must not contain duplicate products.');
    }
    seen.add(validatedItem.productId);
    return validatedItem;
  });
}

function validatePaymentMethod(value) {
  const paymentMethod = value === undefined ? 'ONLINE' : value;
  if (paymentMethod !== 'ONLINE' && paymentMethod !== 'COD') {
    throw new HttpError(400, 'Payment method must be ONLINE or COD.');
  }
  return paymentMethod;
}

function validateOrderNumber(value) {
  const orderNumber = requiredText(value, 'Order ID', 32);
  if (!/^(?:BUYPRO|SHOP)-[A-F0-9]{24}$/.test(orderNumber)) {
    throw new HttpError(400, 'Order ID is invalid.');
  }
  return orderNumber;
}

function validateOrderStatus(value) {
  const validStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  if (typeof value !== 'string' || !validStatuses.includes(value)) {
    throw new HttpError(400, 'Order status is invalid.');
  }
  return value;
}

function validatePaymentStatus(value) {
  if (value !== 'Pending' && value !== 'Paid') {
    throw new HttpError(400, 'Payment status must be Pending or Paid.');
  }
  return value;
}

module.exports = {
  parseCategoryId,
  parseProductId,
  requiredText,
  validateAdminProfile,
  validateCartItem,
  validateCategory,
  validateCustomer,
  validateEmail,
  validateLogin,
  validateOrderNumber,
  validateOrderItems,
  validateOrderStatus,
  validatePaymentStatus,
  validatePasswordChange,
  validatePaymentMethod,
  validateProduct,
  validateRegistration
};
