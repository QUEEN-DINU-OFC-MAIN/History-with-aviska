const mongoose = require('mongoose');

const markSchema = new mongoose.Schema({
    studentId: { type: String, required: true },
    name: { type: String, required: true },
    grade: { type: String, required: true },
    score: { type: Number, required: true },
    total: { type: Number, required: true },
    percentage: { type: Number, required: true },
    wrongQuestions: [{ question: String, selected: String, correct: String }],
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Mark', markSchema);
