// journalController.js — Learner reflection journal (Metacognition Layer)
// Routes: GET /, POST /, GET /:id, PATCH /:id, DELETE /:id
'use strict';

const JournalEntry  = require('../models/JournalEntry');
const { AppError }  = require('../middleware/errorHandler');

async function getAll(req, res, next) {
  try {
    const learnerId = req.params.learnerId ?? req.learner?._id?.toString();
    if (!learnerId) throw new AppError('learnerId is required', 400);

    const { moduleId, limit = 20, before } = req.query;
    const filter = { learnerId };
    if (moduleId) filter.moduleId = moduleId;
    if (before)   filter.createdAt = { $lt: new Date(before) };

    const entries = await JournalEntry.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .lean();

    res.json({ success: true, data: entries });
  } catch (err) { next(err); }
}

async function getOne(req, res, next) {
  try {
    const entry = await JournalEntry.findById(req.params.id).lean();
    if (!entry) throw new AppError('Journal entry not found', 404);
    res.json({ success: true, data: entry });
  } catch (err) { next(err); }
}

async function create(req, res, next) {
  try {
    const learnerId = req.learner?._id?.toString();
    if (!learnerId) throw new AppError('Authentication required', 401);

    const { moduleId, reflectionText, mood, tags } = req.body;
    if (!reflectionText?.trim()) throw new AppError('reflectionText is required', 400);

    const entry = new JournalEntry({
      learnerId,
      moduleId,
      reflectionText,
      mood,
      tags: tags ?? [],
    });
    await entry.save();

    res.status(201).json({ success: true, data: entry.toObject() });
  } catch (err) { next(err); }
}

async function update(req, res, next) {
  try {
    const entry = await JournalEntry.findById(req.params.id);
    if (!entry) throw new AppError('Journal entry not found', 404);

    // Only owner can edit
    if (entry.learnerId.toString() !== req.learner?._id?.toString()) {
      throw new AppError('Not authorised to edit this entry', 403);
    }

    const { reflectionText, mood, tags } = req.body;
    if (reflectionText != null) entry.reflectionText = reflectionText;
    if (mood         != null) entry.mood         = mood;
    if (tags         != null) entry.tags         = tags;

    await entry.save();
    res.json({ success: true, data: entry.toObject() });
  } catch (err) { next(err); }
}

async function remove(req, res, next) {
  try {
    const entry = await JournalEntry.findById(req.params.id);
    if (!entry) throw new AppError('Journal entry not found', 404);

    if (entry.learnerId.toString() !== req.learner?._id?.toString()) {
      throw new AppError('Not authorised to delete this entry', 403);
    }

    await entry.deleteOne();
    res.json({ success: true, message: 'Journal entry deleted' });
  } catch (err) { next(err); }
}

module.exports = { getAll, getOne, create, update, remove };