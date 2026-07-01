// tutor.js — Socratic AI Tutor routes (rate-limited via aiTierLimiter)
'use strict';

const router  = require('express').Router();
const ctrl    = require('../controllers/tutorController');
const { isAuthenticated }  = require('../middleware/auth');
const { aiTierLimiter }    = require('../middleware/rateLimiter');

// POST /check-hypothesis — LLM-assisted fuzzy comparison of prediction vs actual output
router.post('/check-hypothesis', isAuthenticated, ctrl.checkHypothesis);

// POST /exchange     — send a Socratic exchange (auth + rate-limit required)
router.post('/exchange', isAuthenticated, aiTierLimiter, ctrl.exchange);

// GET  /history/:moduleId  — get cached conversation history
router.get('/history/:moduleId', isAuthenticated, ctrl.getHistory);

// DELETE /reset/:moduleId  — clear session and conversation cache
router.delete('/reset/:moduleId', isAuthenticated, ctrl.resetSession);

module.exports = router;