// review.js — Spaced Repetition System routes
'use strict';

const router  = require('express').Router();
const ctrl    = require('../controllers/reviewController');
const { isAuthenticated, optionalAuth } = require('../middleware/auth');

// GET    /due         — cards due for review (auth optional — uses query learnerId)
router.get('/due', optionalAuth, ctrl.getDue);

// GET    /stats        — learner review statistics
router.get('/stats', optionalAuth, ctrl.getStats);

// POST   /review       — submit a review grade (auth required)
router.post('/review', isAuthenticated, ctrl.submitReview);

// POST   /cards        — create a new review card (auth required)
router.post('/cards', isAuthenticated, ctrl.createCard);

// GET    /cards/:id    — get a single card
router.get('/cards/:id', ctrl.getCard);

// DELETE /cards/:id    — delete a card (auth + ownership required)
router.delete('/cards/:id', isAuthenticated, ctrl.removeCard);

module.exports = router;