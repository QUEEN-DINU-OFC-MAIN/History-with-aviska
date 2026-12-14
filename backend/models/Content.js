const mongoose = require('mongoose');

const contentSchema = new mongoose.Schema({
    grade: { type: String, required: true },
    type: { type: String, required: true }, // 'free_pdf', 'paid_pdf', 'live', 'free_video'
    title: { type: String, required: true },
    url: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Content', contentSchema);
