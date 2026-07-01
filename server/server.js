// server.js — PyDiscovery API entry point
// All routers are mounted here.  The error handler is registered LAST.
'use strict';

require('dotenv').config();

// Validate env BEFORE any other import pulls in mongoose.
// exit(1) immediately if anything is missing or malformed.
const env = require('./config/env');

const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const morgan  = require('morgan');

const { connect } = require('./config/db');
const { errorHandler } = require('./middleware/errorHandler');

// ── Router imports ────────────────────────────────────────────────────────────
const authRouter     = require('./routes/auth');
const learnersRouter = require('./routes/learners');
const modulesRouter  = require('./routes/modules');
const sandboxRouter  = require('./routes/sandbox');
const tutorRouter    = require('./routes/tutor');
const journalRouter  = require('./routes/journal');
const reviewRouter   = require('./routes/review');

const app = express();

// ── Global middleware ─────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: env.CLIENT_ORIGIN,
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(mongoSanitize());   // sanitise $ and . from req.body/params/query
app.use(morgan('dev'));

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

// ── API routers ───────────────────────────────────────────────────────────────
// Each router is prefixed by its resource name, keeping routes co-located
// with their controller/service bundle while staying RESTful.
app.use('/api/auth',     authRouter);
app.use('/api/learners', learnersRouter);
app.use('/api/modules',  modulesRouter);
app.use('/api/sandbox',  sandboxRouter);
app.use('/api/tutor',    tutorRouter);
app.use('/api/journal',  journalRouter);
app.use('/api/review',   reviewRouter);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((_req, _res, next) => {
  next(Object.assign(new Error('Not found'), { statusCode: 404 }));
});

// ── Global error handler — LAST in chain ─────────────────────────────────────
app.use(errorHandler);

// ── SIGTERM graceful shutdown ────────────────────────────────────────────────
// Docker sends SIGTERM when `docker stop` runs.  Close the MongoDB connection
// so in-flight requests complete before the process exits.
process.on('SIGTERM', async () => {
  console.log('[server] SIGTERM received — closing gracefully…');
  try {
    const mongoose = require('mongoose');
    await mongoose.connection.close();
    console.log('[server] MongoDB connection closed.');
  } catch (err) {
    console.error('[server] MongoDB close error:', err);
  }
  process.exit(0);
});

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT    = Number(env.PORT);
const MODE    = env.NODE_ENV;

connect().then(() => {
  app.listen(PORT, () => {
    console.log(`[server] listening on ${PORT} (${env.NODE_ENV})`);
    console.log('[routes] /api/auth  /api/learners  /api/modules  /api/sandbox  /api/tutor  /api/journal  /api/review');
  });
}).catch(err => {
  console.error('[db] connection failed:', err);
  process.exit(1);
});

module.exports = app;