const mongoose = require('mongoose');
const schema = new mongoose.Schema({
    grade: { type: String, required: true },
    day: { type: String, required: true },
    time: { type: String, required: true },
    subject: { type: String, required: true }
});
module.exports = mongoose.model('Timetable', schema);
