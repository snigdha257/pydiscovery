// config/db.js — mongoose connection singleton
const mongoose = require('mongoose');

async function connect() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log(`[db] connected to ${process.env.MONGO_URI}`);
  } catch (err) {
    console.error('[db] connection error:', err.message);
    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  await mongoose.connection.close();
  console.log('[db] connection closed via SIGINT');
  process.exit(0);
});

module.exports = { connect };