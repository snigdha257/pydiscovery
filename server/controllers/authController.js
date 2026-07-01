// controllers/authController.js
const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { z }  = require('../../shared/schemas.js'); // Zod
const Learner = require('../models/Learner');

// ── Local Zod schema for auth payload ──────────────────────

const registerSchema = z.object({
  name:     z.string().min(1, 'name is required'),
  email:    z.string().email('invalid email'),
  password: z.string().min(8, 'password must be at least 8 characters'),
});

const loginSchema = z.object({
  email:    z.string().email('invalid email'),
  password: z.string().min(1, 'password is required'),
});

// ── Helper ─────────────────────────────────────────────────

/** Attach a signed JWT and lean learner object to a response */
function respondWithToken(res, learner, statusCode = 200) {
  const token = learner.generateJWT();
  const { passwordHash: _, ...lean } = learner.toObject();
  return res.status(statusCode).json({ token, learner: lean });
}

// ── Controller actions ─────────────────────────────────────

async function register(req, res, next) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { name, email, password } = parsed.data;

  const existing = await Learner.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({ error: 'Email already registered' });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const learner = await Learner.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
  });

  respondWithToken(res, learner, 201);
}

async function login(req, res, next) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { email, password } = parsed.data;

  const learner = await Learner.findOne({ email: email.toLowerCase() })
    .select('+passwordHash');
  if (!learner) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const valid = await bcrypt.compare(password, learner.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  learner.lastActive = new Date();
  await learner.save({ validateBeforeSave: false });

  respondWithToken(res, learner);
}

async function getMe(req, res, next) {
  const { passwordHash: _, ...lean } = req.learner.toObject();
  res.json({ learner: lean });
}

module.exports = { register, login, getMe };