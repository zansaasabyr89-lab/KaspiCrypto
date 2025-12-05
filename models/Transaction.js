const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
  time: { type: Date, default: Date.now },
  from: String,
  to: String,
  amount: Number,
  fee: Number,
  note: String,
  type: String
});

module.exports = mongoose.model('Transaction', TransactionSchema);
