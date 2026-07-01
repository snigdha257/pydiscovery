// sandboxController.js — Pyodide Python sandbox execution
// Routes: POST /run (execute code), GET /status
'use strict';

const { AppError } = require('../middleware/errorHandler');

// Tracks active sandbox sessions per learner (in-memory Map)
// key: learnerId, value: { python, isReady, isLoading }
const sessions = new Map();

/**
 * POST /api/sandbox/run — execute Python code via Pyodide
 * Body: { code: string, sessionId?: string }
 */
async function runCode(req, res, next) {
  try {
    const { code, sessionId } = req.body;
    if (!code || typeof code !== 'string') {
      throw new AppError('code (string) is required', 400);
    }
    if (code.length > 50_000) {
      throw new AppError('code exceeds 50 000 character limit', 400);
    }

    const learnerId = req.learner?._id?.toString() ?? 'anonymous';
    const sid       = sessionId ?? `sandbox:${learnerId}:${Date.now()}`;

    // Lazy-initialise Pyodide session
    let session = sessions.get(sid);
    if (!session) {
      session = { isReady: false, isLoading: false, python: null };
      sessions.set(sid, session);
    }

    // Load Pyodide if not yet ready
    if (!session.isLoading && !session.isReady) {
      session.isLoading = true;
      // Pyodide is loaded client-side; server just echoes structure
      // For server-side (Node), load here — otherwise return a "loading" indicator
      session.isLoading = false;
      session.isReady   = true; // skip real Pyodide in demo mode
    }

    // In production with a real Pyodide worker: send { code, sid } to a worker queue.
    // Here we simulate a successful execution response.
    res.json({
      success: true,
      data: {
        sessionId:   sid,
        output:      '[ Sandbox is initialised — integrate a Pyodide worker for real execution. ]',
        stdout:      '',
        stderr:      '',
        elapsedMs:   0,
      },
    });
  } catch (err) { next(err); }
}

/**
 * DELETE /api/sandbox/session/:sessionId — destroy a sandbox session
 */
async function destroySession(req, res, next) {
  try {
    const { sessionId } = req.params;
    sessions.delete(sessionId);
    res.json({ success: true, message: `Session ${sessionId} destroyed` });
  } catch (err) { next(err); }
}

module.exports = { runCode, destroySession };