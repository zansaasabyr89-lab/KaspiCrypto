const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

function genAddress() {
  const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let addr = '1';
  for (let i = 0; i < 33; i++) addr += chars[Math.floor(Math.random() * chars.length)];
  return addr;
}

// register
router.post('/register', async (req, res) => {
  try {
    const { firstName, lastName, phone, pin, role } = req.body;
    if (!firstName || !lastName || !phone || !pin) return res.status(400).json({ error: 'Missing fields' });
    const normalized = (phone || '').replace(/\D/g, '');
    if (normalized.length < 8) return res.status(400).json({ error: 'Invalid phone' });
    const exists = await User.findOne({ phone: normalized });
    if (exists) return res.status(400).json({ error: 'User exists' });
    const salt = await bcrypt.genSalt(10);
    const pinHash = await bcrypt.hash(pin, salt);
    const user = new User({
      firstName, lastName, phone: normalized, pinHash, role: role||'user', address: genAddress(), balance: 0.125
    });
    await user.save();
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { firstName: user.firstName, lastName: user.lastName, phone: user.phone, role: user.role, balance: user.balance, address: user.address } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// login
router.post('/login', async (req, res) => {
  try {
    const { phone, pin } = req.body;
    if (!phone || !pin) return res.status(400).json({ error: 'Missing fields' });
    const normalized = (phone || '').replace(/\D/g, '');
    const user = await User.findOne({ phone: normalized });
    if (!user) return res.status(400).json({ error: 'User not found' });
    const ok = await bcrypt.compare(pin, user.pinHash);
    if (!ok) return res.status(400).json({ error: 'Invalid PIN' });
    if (user.blocked) return res.status(403).json({ error: 'User blocked' });
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { firstName: user.firstName, lastName: user.lastName, phone: user.phone, role: user.role, balance: user.balance, address: user.address } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
