const mysql = require('mysql2/promise');

function createPool(env = process.env) {
  const missing = ['MYSQL_HOST', 'MYSQL_USER', 'MYSQL_DATABASE', 'MYSQL_PASSWORD']
    .filter((name) => typeof env[name] !== 'string');

  if (missing.length > 0) {
    throw new Error(`Missing MySQL configuration: ${missing.join(', ')}. Copy .env.example to .env and set local values.`);
  }
  if (env.MYSQL_DATABASE.toLowerCase() !== 'shopease') {
    throw new Error('MYSQL_DATABASE must be the existing shopease database.');
  }

  return mysql.createPool({
    host: env.MYSQL_HOST,
    port: Number(env.MYSQL_PORT || 3306),
    user: env.MYSQL_USER,
    password: env.MYSQL_PASSWORD,
    database: env.MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    decimalNumbers: true
  });
}

module.exports = { createPool };
