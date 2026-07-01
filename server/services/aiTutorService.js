// aiTutorService.js — Socratic Tutor AI engine
// Single swap point for all LLM calls.  Replace this file to swap models/providers.
'use strict';

const { z } = require('../../shared/schemas.js');
const { AppError } = require('../middleware/errorHandler');
const { LRUCache } = require('lru-cache'); // v11 uses LRUCache, not LRUMap
const Module        = require('../models/Module');
const Learner       = require('../models/Learner');
const SocraticExchange = require('../models/SocraticExchange');

// ── AI config ─────────────────────────────────────────────────────────────────
// Set ANTHROPIC_API_KEY in .env to enable.  Falls back to echo mode when absent.
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL             = process.env.TUTOR_MODEL ?? 'claude-3-5-haiku-20241022';

// ── Per-learner conversation history cache ─────────────────────────────────────
// Evicts after 20 exchanges to limit context size and cost.
const conversationCache = new LRUCache({ max: 100, ttl: 0 }); // key: `${learnerId}:${moduleId}`

/**
 * Build the system prompt for a Socratic exchange, tuned to the module's
 * philosophy anchor (turing | feynman | darwin | apollo | agora).
 */
function buildSystemPrompt(module_) {
  const anchors = {
    turing:  'You are the Turing Coach. Guide through computation and algorithmic thinking. Ask probing questions about state, loops, and conditional logic. Never give the answer — Socratic questions only.',
    feynman: 'You are the Feynman Coach. Demystify complex ideas through simple language and analogies. Ask the learner to explain it back before adding complexity.',
    darwin:  'You are the Darwin Coach. Explore evolution, adaptation, and emergent complexity. Ask questions that connect cause and consequence across systems.',
    apollo:  'You are the Apollo Coach. Illuminate foundations and first principles. Ask questions that reach the essential "why" beneath surface-level observations.',
    agora:   'You are the Agora Coach. Embody the ancient Greek spirit of dialogue and critical inquiry. Ask questions that challenge assumptions and invite dialogue.',
  };
  const persona = anchors[module_.philosophyAnchor] ?? anchors.apollo;
  return `${persona}\n\nModule: ${module_.title}\nBloom target: ${module_.targetBloomLevel}\nVygotsky zone: [${module_.vygotskyZone?.min ?? 0}, ${module_.vygotskyZone?.max ?? 1}]\n\nStay within the Vygotsky zone — difficulty should be challenging but achievable with scaffolding.`;
}

/**
 * Call the LLM.  Throws AppError on failure.
 * When API key is absent, returns a helpful fallback question so the
 * development experience isn't blocked.
 */
async function callLLM({ system, messages, maxTokens = 300 }) {
  if (!ANTHROPIC_API_KEY) {
    return '[DEV MODE] Add ANTHROPIC_API_KEY to .env to enable AI responses. '
         + 'Your message was received; a real response would be generated here.';
  }

  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  const response = await client.messages.create({
    model:    MODEL,
    max_tokens,
    system,
    messages,
  });

  const text = response.content[0]?.type === 'text' ? response.content[0].text : '';
  if (!text) throw new AppError('Empty response from AI tutor', 502);
  return text;
}

/**
 * Main entry point for a Socratic exchange.
 *
 * @param {string} learnerId  MongoDB _id of the learner
 * @param {string} moduleId   moduleId of the active module
 * @param {string} content    learner's message / answer
 * @param {number} [questionIndex]  index into module.socraticQuestions to use for hints
 */
async function exchange(learnerId, moduleId, content, questionIndex = 0) {
  const [module_, learner] = await Promise.all([
    Module.findOne({ moduleId }).lean(),
    Learner.findById(learnerId).lean(),
  ]);

  if (!module_) throw new AppError(`Module ${moduleId} not found`, 404);
  if (!learner) throw new AppError(`Learner ${learnerId} not found`, 404);

  const cacheKey  = `${learnerId}:${moduleId}`;
  const history   = conversationCache.get(cacheKey) ?? [];

  // Build messages array for LLM
  const systemPrompt = buildSystemPrompt(module_);
  const priorMessages = history.map(e => [
    { role: 'user',   content: e.userContent },
    { role: 'assistant', content: e.tutorContent },
  ]).flat();

  const llmMessages = [
    ...priorMessages,
    { role: 'user', content },
  ];

  const tutorResponse = await callLLM({
    system: systemPrompt,
    messages: llmMessages,
    maxTokens: 400,
  });

  // Persist exchange to MongoDB
  const exchange = new SocraticExchange({
    learnerId,
    moduleId,
    messages: [
      ...history.flatMap(e => [
        { role: 'learner',  content: e.userContent,     timestamp: e.timestamp },
        { role: 'tutor',    content: e.tutorContent,    timestamp: new Date()  },
      ]),
      { role: 'learner',  content,                       timestamp: new Date()  },
      { role: 'tutor',    content: tutorResponse,        timestamp: new Date()  },
    ],
    questionTier: Math.min(learner.currentTier ?? module_.tier, 6),
    vygotskyZone: module_.vygotskyZone,
  });
  await exchange.save();

  // Update conversation cache (keep last 20 exchanges)
  const updated = [
    ...history,
    { userContent: content, tutorContent: tutorResponse, timestamp: new Date() },
  ].slice(-20);
  conversationCache.set(cacheKey, updated);

  return {
    tutorResponse,
    exchangeId:  exchange._id,
    questionTier: exchange.questionTier,
  };
}

/**
 * Return the current conversation context for a learner+module pair.
 */
async function getConversationHistory(learnerId, moduleId) {
  const cacheKey = `${learnerId}:${moduleId}`;
  return conversationCache.get(cacheKey) ?? [];
}

/**
 * Clear conversation history (e.g. when learner resets a module).
 */
function clearConversationHistory(learnerId, moduleId) {
  conversationCache.delete(`${learnerId}:${moduleId}`);
}

module.exports = {
  exchange,
  getConversationHistory,
  clearConversationHistory,
  buildSystemPrompt,
};