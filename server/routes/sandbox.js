// sandbox.js — Python execution sandbox routes
'use strict';

const router = require('express').Router();
const ctrl   = require('../controllers/sandboxController');
const { optionalAuth } = require('../middleware/auth');

// POST /run   — execute Python code (auth optional)
router.post('/run', optionalAuth, ctrl.runCode);

// DELETE /session/:sessionId — destroy a sandbox session
router.delete('/session/:sessionId', ctrl.destroySession);

module.exports = router;