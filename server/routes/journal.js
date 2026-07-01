// journal.js — Reflection journal routes
'use strict';

const router  = require('express').Router();
const ctrl    = require('../controllers/journalController');
const { isAuthenticated, optionalAuth } = require('../middleware/auth');

// GET    /              — list entries (auth optional; filters by learnerId)
router.get('/', optionalAuth, ctrl.getAll);

// GET    /:id           — single entry
router.get('/:id', ctrl.getOne);

// POST   /              — create entry (auth required)
router.post('/', isAuthenticated, ctrl.create);

// PATCH  /:id           — update entry (auth + ownership required)
router.patch('/:id', isAuthenticated, ctrl.update);

// DELETE /:id           — delete entry (auth + ownership required)
router.delete('/:id', isAuthenticated, ctrl.remove);

module.exports = router;