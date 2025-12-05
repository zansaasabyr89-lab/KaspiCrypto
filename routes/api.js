const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Transaction = require('../models/Transaction');

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

async function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: 'No token' });
  const parts = auth.split(' ');
  if (parts.length !== 2) return res.status(401).json({ error: 'Bad auth' });
  const token = parts[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.id;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// public users list (no sensitive data)
router.get('/users', async (req, res) => {
  const users = await User.find({}, 'firstName lastName phone role blocked balance address');
  res.json({ users });
});

// get current user
router.get('/me', authMiddleware, async (req, res) => {
  const u = await User.findById(req.userId, '-pinHash');
  if (!u) return res.status(404).json({ error: 'Not found' });
  res.json({ user: u });
});

// address (generate new)
router.post('/address', authMiddleware, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: 'Not found' });
  // generate simple address
  const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let addr = '1';
  for (let i = 0; i < 33; i++) addr += chars[Math.floor(Math.random() * chars.length)];
  user.address = addr;
  await user.save();
  res.json({ address: addr });
});

// transaction
router.post('/transaction', authMiddleware, async (req, res) => {
  try {
    const { toPhone, amount, fee, note } = req.body;
    const amt = Number(amount) || 0;
    const f = Number(fee) || 0;
    if (amt <= 0) return res.status(400).json({ error: 'Invalid amount' });
    const from = await User.findById(req.userId);
    if (!from) return res.status(404).json({ error: 'Sender not found' });
    if (from.blocked) return res.status(403).json({ error: 'Sender blocked' });
    const normalized = (toPhone || '').replace(/\D/g, '');
    const to = await User.findOne({ phone: normalized });
    if (!to) return res.status(400).json({ error: 'Recipient not found' });
    if (to.phone === from.phone) return res.status(400).json({ error: 'Cannot send to yourself' });
    if (to.blocked) return res.status(403).json({ error: 'Recipient blocked' });
    if ((from.balance || 0) < amt + f) return res.status(400).json({ error: 'Insufficient funds' });

    from.balance = Number(from.balance) - (amt + f);
    to.balance = Number(to.balance) + amt;

    const time = new Date();
    from.history.push({ time, type: 'OUT', amount: amt, other: to.phone, note });
    to.history.push({ time, type: 'IN', amount: amt, other: from.phone, note });
    if (f > 0) from.history.push({ time, type: 'FEE', amount: f, other: 'NETWORK', note: 'Комиссия сети' });

    await from.save();
    await to.save();

    const tx = new Transaction({ from: from.phone, to: to.phone, amount: amt, fee: f, note, type: 'transfer' });
    await tx.save();

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// history
router.get('/history', authMiddleware, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: 'Not found' });
  res.json({ history: user.history });
});

// mining (virtual)
router.post('/mining', authMiddleware, async (req, res) => {
  const REWARD = 0.0003;
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: 'Not found' });
  if (user.blocked) return res.status(403).json({ error: 'Blocked' });
  user.balance = Number(user.balance) + REWARD;
  user.history.push({ time: new Date(), type: 'MINING', amount: REWARD, other: 'BLOCK', note: 'Награда за блок' });
  await user.save();
  res.json({ reward: REWARD });
});

module.exports = router;
