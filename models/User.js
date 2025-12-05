const mongoose = require('mongoose');

const HistorySchema = new mongoose.Schema({
  time: { type: Date, default: Date.now },
  type: String,
  amount: Number,
  other: String,
  note: String
}, { _id: false });

const UserSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  phone: { type: String, required: true, unique: true },
  pinHash: { type: String, required: true },
  role: { type: String, default: 'user' },
  blocked: { type: Boolean, default: false },
  balance: { type: Number, default: 0.125 },
  address: { type: String },
  history: { type: [HistorySchema], default: [] }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
