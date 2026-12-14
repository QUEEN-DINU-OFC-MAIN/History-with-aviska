const mongoose = require('mongoose');
const schema = new mongoose.Schema({
    studentId: String, name: String, grade: String, issuedDate: { type: Date, default: Date.now }
});
module.exports = mongoose.model('Certificate', schema);
