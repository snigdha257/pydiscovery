// modules.js — Curriculum module routes
'use strict';

const router = require('express').Router();
const ctrl   = require('../controllers/modulesController');
const { optionalAuth } = require('../middleware/auth');

// GET /           — list modules (public, filterable by tier / bloomLevel)
router.get('/', ctrl.getAll);

// GET /:moduleId  — public detail
router.get('/:moduleId', ctrl.getOne);

// GET /:moduleId/path — curriculum graph with readiness for a learner (auth optional)
router.get('/:moduleId/path', optionalAuth, ctrl.getModulePath);

// POST /          — admin-only (no validate() here — body is full ModuleSchema)
router.post('/', ctrl.create);

// DELETE /:moduleId — admin-only
router.delete('/:moduleId', ctrl.remove);

module.exports = router;