require('dotenv').config();
const { createApp } = require('./app.cjs');
const { createPool } = require('./db.cjs');

let pool;

async function startServer() {
  pool = createPool();
  await pool.query('SELECT 1');
  const app = createApp({ pool, jwtSecret: process.env.JWT_SECRET });
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '127.0.0.1';
  const server = app.listen(port, host, () => {
    console.log(`BuyPro Express API listening on http://${host}:${port}`);
  });

  const shutdown = () => {
    server.close(async () => {
      await pool.end();
      process.exitCode = 0;
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

startServer().catch(async (error) => {
  console.error(`BuyPro API could not start: ${error.message}`);
  if (pool) {
    try {
      await pool.end();
    } catch (shutdownError) {
      console.error(`BuyPro MySQL pool could not close: ${shutdownError.message}`);
    }
  }
  process.exitCode = 1;
});
