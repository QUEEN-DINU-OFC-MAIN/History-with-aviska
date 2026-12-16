const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
    studentId: { type: String, required: true },
    name: { type: String, required: true },
    grade: { type: String, required: true },
    month: { type: String, required: true }, // '2026-01'
    amount: { type: Number, default: 0 },
    slipUrl: { type: String, required: true },
    reference: { type: String, default: '' },
    note: { type: String, default: '' },
    status: { type: String, default: 'pending' }, // pending, approved, rejected
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Payment', paymentSchema);
