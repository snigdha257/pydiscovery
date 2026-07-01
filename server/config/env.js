// env.js — Validate all required environment variables through Zod at startup.
// Run BEFORE mongoose.connect() so the process exits immediately with a clear
// message if any variable is missing or malformed.
'use strict';

const { z } = require('../../shared/schemas.js');

const envSchema = z.object({
  PORT:            z.string().regex(/^\d+$/, 'PORT must be a numeric string').default('5000'),
  NODE_ENV:        z.enum(['development', 'test', 'production']).default('development'),
  CLIENT_ORIGIN:   z.string().url().default('http://localhost:5173'),
  MONGO_URI:       z.string().min(1, 'MONGO_URI is required').describe('MongoDB connection string'),
  JWT_SECRET:      z.string().min(32, 'JWT_SECRET must be at least 32 characters').describe('Secret for signing JWTs — use a long random string in production'),
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY:    z.string().optional(),
  SENTRY_DSN:        z.string().url().optional().or(z.literal('')),
  TUTOR_MODEL:       z.string().optional().default('claude-3-5-haiku-20241022'),
});

/**
 * Parse and validate process.env through the Zod schema.
 * Logs every variable (with secrets redacted) so operator can verify what's set.
 * Exits with a clear multi-line message on any validation failure.
 *
 * @returns {z.infer<typeof envSchema>}  the parsed+coerced env object
 */
function loadEnv() {
  console.log('\n[env] validating configuration…');

  // Pull only the keys defined in the schema so extra env vars don't cause errors
  const raw = {
    PORT:           process.env.PORT,
    NODE_ENV:       process.env.NODE_ENV,
    CLIENT_ORIGIN:  process.env.CLIENT_ORIGIN,
    MONGO_URI:      process.env.MONGO_URI,
    JWT_SECRET:     process.env.JWT_SECRET,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    OPENAI_API_KEY:    process.env.OPENAI_API_KEY,
    SENTRY_DSN:        process.env.SENTRY_DSN,
    TUTOR_MODEL:       process.env.TUTOR_MODEL,
  };

  const result = envSchema.safeParse(raw);

  if (!result.success) {
    const lines = ['\n[env] ❌  Validation failed — missing or malformed environment variables:\n'];
    for (const issue of result.error.issues) {
      lines.push(`  • ${issue.path.join('.')}: ${issue.message}`);
    }
    lines.push('\n[env] Fix the above and re-run.  See .env.example for required values.\n');
    console.error(lines.join('\n'));
    process.exit(1);
  }

  const env = result.data;

  // Operator-facing summary (secrets redacted to first 8 chars)
  const secretPreview = s => s ? `${s.slice(0, 8)}…` : '(not set)';
  console.log('[env] ✓  loaded:');
  console.log(`       NODE_ENV       = ${env.NODE_ENV}`);
  console.log(`       PORT           = ${env.PORT}`);
  console.log(`       CLIENT_ORIGIN  = ${env.CLIENT_ORIGIN}`);
  console.log(`       MONGO_URI      = ${env.MONGO_URI}`);
  console.log(`       JWT_SECRET     = ${secretPreview(env.JWT_SECRET)}`);
  console.log(`       ANTHROPIC_API_KEY = ${secretPreview(env.ANTHROPIC_API_KEY)}`);
  console.log(`       OPENAI_API_KEY    = ${secretPreview(env.OPENAI_API_KEY)}`);
  console.log(`       SENTRY_DSN     = ${env.SENTRY_DSN ? env.SENTRY_DSN : '(not set)'}`);
  console.log(`       TUTOR_MODEL    = ${env.TUTOR_MODEL ?? '(default)'}`);

  return env;
}

// Eagerly validate on import — server.js imports this file once at boot.
// If validation fails the process terminates here before anything else runs.
const env = loadEnv();

module.exports = env;