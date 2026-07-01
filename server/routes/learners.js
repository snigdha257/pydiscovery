// learners.js — Learner CRUD routes
'use strict';

const router    = require('express').Router();
const ctrl      = require('../controllers/learnersController');
const { isAuthenticated, optionalAuth } = require('../middleware/auth');

// GET    /               public list (no auth)
router.get('/', optionalAuth, ctrl.getAll);

// GET    /:id            public detail (no auth)
router.get('/:id', optionalAuth, ctrl.getOne);

// GET    /:id/progress   requires auth — returns curriculum path + knowledge states
router.get('/:id/progress', isAuthenticated, ctrl.getProgress);

// PATCH  /me/progress   update own knowledge state (module/layer completion, hypothesis accuracy)
router.patch('/me/progress', isAuthenticated, ctrl.patchProgress);

// PATCH  /:id            requires auth — only self or admin
router.patch('/:id', isAuthenticated, ctrl.update);

// DELETE /:id            requires auth
router.delete('/:id', isAuthenticated, ctrl.remove);

module.exports = router;