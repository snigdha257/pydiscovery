const express = require('express');
const Annotation = require('../models/Annotation');
const { isAuthenticated } = require('../middleware/auth');

const router = express.Router({ mergeParams: true });

// GET /api/sandbox/annotations?moduleId=xxx  — get all annotations for current learner + module
router.get('/', isAuthenticated, async (req, res, next) => {
  try {
    const { moduleId } = req.query;
    if (!moduleId) {
      return res.status(400).json({ error: 'moduleId query param required' });
    }
    const annotations = await Annotation.forLearnerModule(req.learner._id.toString(), moduleId);
    res.json(annotations);
  } catch (err) {
    next(err);
  }
});

// POST /api/sandbox/annotations  — create or replace annotation for a line
router.post('/', isAuthenticated, async (req, res, next) => {
  try {
    const { moduleId, lineNumber, note } = req.body;
    if (!moduleId || !lineNumber || !note) {
      return res.status(400).json({ error: 'moduleId, lineNumber, and note are required' });
    }
    if (lineNumber < 1) {
      return res.status(400).json({ error: 'lineNumber must be >= 1' });
    }
    const annotation = await Annotation.findOneAndUpdate(
      { learner: req.learner._id.toString(), moduleId, lineNumber },
      { note },
      { new: true, upsert: true, runValidators: true }
    );
    res.status(201).json(annotation);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/sandbox/annotations/:annotationId
router.delete('/:annotationId', isAuthenticated, async (req, res, next) => {
  try {
    const annotation = await Annotation.findOneAndDelete({
      _id: req.params.annotationId,
      learner: req.learner._id.toString(),
    });
    if (!annotation) {
      return res.status(404).json({ error: 'Annotation not found' });
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;