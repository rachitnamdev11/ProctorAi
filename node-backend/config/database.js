// =============================================================
// config/database.js — Mongoose Connection Manager
// =============================================================
// Connects to MongoDB using the MONGODB_URI from .env.
// Call connectDB() once in server.js before starting the server.
//
// Features:
//  - Retries on connection failure with exponential backoff
//  - Logs connection events
//  - Graceful shutdown on SIGINT
// =============================================================

'use strict';

const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/proctor_ai';
const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3000;

let retryCount = 0;

/**
 * Connects to MongoDB. Retries up to MAX_RETRIES times on failure.
 */
async function connectDB() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });

    retryCount = 0;
    console.log(`\n✅ MongoDB connected: ${mongoose.connection.host}`);

  } catch (err) {
    retryCount += 1;
    console.error(`❌ MongoDB connection failed (attempt ${retryCount}/${MAX_RETRIES}): ${err.message}`);

    if (retryCount < MAX_RETRIES) {
      const delay = RETRY_DELAY_MS * retryCount;
      console.log(`   Retrying in ${delay / 1000}s...`);
      setTimeout(connectDB, delay);
    } else {
      console.error('   Max retries reached. Could not connect to MongoDB.');
      console.error('   Make sure MongoDB is running: mongod --dbpath /data/db');
      process.exit(1);
    }
  }
}

// ── Connection Event Listeners ────────────────────────────
mongoose.connection.on('connected', () => {
  console.log('📦 Mongoose: connection established');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ Mongoose connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.warn('⚠️  Mongoose disconnected');
});

// ── Graceful Shutdown ─────────────────────────────────────
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  console.log('🔒 MongoDB connection closed on app termination');
  process.exit(0);
});

module.exports = connectDB;
