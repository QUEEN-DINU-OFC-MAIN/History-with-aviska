const mongoose = require('mongoose');
const schema = new mongoose.Schema({
    grade: { type: String, required: true },
    question: { type: String, required: true },
    options: [String],
    answer: { type: String, required: true }
});
module.exports = mongoose.model('MCQ', schema);
